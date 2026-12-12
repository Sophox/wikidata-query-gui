export const QuerySamples = ( function ( $ ) {
	'use strict';

	/**
	 * QuerySamples API for the Wikibase query service
	 *
	 * @class wikibase.queryService.api.QuerySamples
	 * @license GNU GPL v2+
	 *
	 * @author Stanislav Malyshev
	 * @author Jonas Kress
	 * @constructor
	 */
	function SELF( language, settings ) {
		this._language = language;

		if ( !settings ) {
			throw new Error( 'Invalid method call: query sample settings are missing!' );
		}
		this._apiUrl = settings.server + settings.apiPath;
		this._pageTitle = settings.pageTitle;
		this._pageUrl = settings.server + settings.pagePathElement + 'Special:MyLanguage/' + this._pageTitle;
	}

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._language = null;

	/**
	 * @return {jQuery.Promise} Object taking list of example queries { title:, query: }
	 */
	SELF.prototype.getExamples = function () {
		const self = this;

		return this._parsePage(
			this._pageTitle + '/' + this._language
		).catch( function () {
			// retry without language
			return self._parsePage( self._pageTitle );
		} ).then( function ( response ) {
			return self._parseHTML( response.parse.text );
		} );
	};

	/**
	 * Parse the contents of a page using the API.
	 *
	 * @param {string} title page title
	 * @return {jQuery.Promise}
	 */
	SELF.prototype._parsePage = function ( title ) {
		return this._apiGet( {
			action: 'parse',
			page: title,
			redirects: '1',
			prop: 'text',
			wrapoutputclass: '',
			disableeditsection: '1',
			smaxage: '600',
			maxage: '600',
			disabletoc: '1'
			// DO NOT SET any of the following, as they unshare parser cache
			// (compare ApiParse::makeParserOptions): disablelimitreport/disablepp,
			// (section)preview, disabletidy, and wrapoutputclass != ''.
		} );
	};

	/**
	 * Make an anonymous GET request to the API,
	 * using version 2 of the JSON response format.
	 *
	 * @param {Object} params request parameters
	 * @return {jQuery.Promise}
	 */
	SELF.prototype._apiGet = function ( params ) {
		return $.getJSON( this._apiUrl, $.extend( {}, params, {
			format: 'json',
			formatversion: 2,
			origin: '*'
		} ) ).then( function ( response ) {
			if ( 'error' in response ) {
				throw response.error;
			}
			return response;
		} );
	};

	/**
	 * Find closest header element one higher than this one
	 *
	 * @param {jQuery} element Header element
	 * @return {null|jQuery} Header element
	 * @private
	 */
	SELF.prototype._findPrevHeader = function ( element ) {
		const tag = element.children( ':first' ).prop( 'tagName' );
		if ( tag[0] !== 'H' && tag[0] !== 'h' ) {
			return null;
		}
		return this._findPrev( element, '.mw-heading' + ( tag.substr( 1 ) - 1 ) );
	};

	/**
	 * Find previous element matching the selector
	 *
	 * @param {jQuery} element
	 * @param {string} selector
	 * @return {jQuery}
	 * @private
	 */
	SELF.prototype._findPrev = function ( element, selector ) {
		let prev = element.prev().filter( selector );
		if ( prev.length > 0 ) {
			return prev;
		}
		prev = element.prevUntil( selector ).last().prev();
		if ( prev.length > 0 ) {
			return prev;
		}

		prev = element.parent();
		if ( prev.length === 0 ) {
			return prev;
		}
		return this._findPrev( prev, selector );
	};

	SELF.prototype._extractTagsFromSPARQL = function ( sparql ) {
		const tags = sparql.match( /\b[QP]\d+\b/g ) || [];

		// Sophox: also OSM keys and metadata predicates (osmt:name, osmm:loc), labeled by api.Wikibase
		return tags.concat( sparql.match( /\bosm[mt]:[-_A-Za-z0-9]+/g ) || [] );
	};

	SELF.prototype._parseHTML = function ( html ) {
		// Sophox: parse in an inert document so the wiki page's <img> URLs are not requested
		// (relative ones would hit our own host, and the Content Security Policy blocks the others)
		const div = document.implementation.createHTMLDocument( '' ).createElement( 'div' );
		const self = this;
		div.innerHTML = html;
		// Find all SPARQL Templates
		const examples = $( div ).find( '.mw-highlight' ).map( function () {
			const $this = $( this );

			$this.find( '.lineno' ).remove();

			const query = $this.text().trim();
			// Find preceding title element
			const titleEl = self._findPrev( $this, '.mw-heading2,.mw-heading3,.mw-heading4,.mw-heading5,.mw-heading6,.mw-heading7' );
			if ( !titleEl || !titleEl.length ) {
				return null;
			}
			const title = titleEl.children( ':first' ).text().trim();
			// Sophox: the category is the heading itself, not the edit links next to it; no category for top-level headings
			const categoryEl = self._findPrevHeader( titleEl );
			return {
				title,
				query,
				href: self._pageUrl + '#' + encodeURIComponent( title.replace( / /g, '_' ) ).replace( /%/g, '.' ),
				tags: self._extractTagsFromSPARQL( query ),
				category: categoryEl ? categoryEl.children( ':first' ).text().trim() : ''
			};
		} ).get();
		// group by category
		return _.flatten( _.toArray( _.groupBy( examples, 'category' ) ) );
	};

	/**
	 * Set the language for the query samples.
	 *
	 * @param {string} language
	 */
	SELF.prototype.setLanguage = function ( language ) {
		this._language = language;
	};

	/**
	 * Get the language for the query samples.
	 *
	 * @return {string} language
	 */
	SELF.prototype.getLanguage = function () {
		return this._language;
	};

	/**
	 * Get the URL of the page where query examples are defined.
	 *
	 * @return {string} URL
	 */
	SELF.prototype.getExamplesPageUrl = function () {
		return this._pageUrl;
	};

	return SELF;

}( jQuery ) );
