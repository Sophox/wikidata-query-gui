import { i18n } from '../ui/i18n/i18n.mjs';

export const UrlShortener = ( function ( $ ) {
	'use strict';

	/*
	 * Service callbacks.
	 * The callback should accept URL and return either HTML or a promise,
	 * which should resolve to the shortened URL.
	 */
	const SERVICE_PROVIDERS = {
		'tinyurl': function ( url ) {
			return this._getTinyUrl( url );
		},
		// WMF production shortener, lives on Meta wiki
		'wmf': function ( url ) {
			return this._getWikiShort( url, 'meta.wikimedia.org' );
		},
		// Do not use this one in production! This is for testing only!
		'wikibeta': function ( url ) {
			return this._getWikiShort( url, 'en.wikipedia.beta.wmflabs.org' );
		}
	};

	/**
	 * URL shortener service abstraction.
	 *
	 * @class wikibase.queryService.api.UrlShortener
	 * @license GNU GPL v2+
	 *
	 * @author Stanislav Malyshev
	 * @constructor
	 * @param {string} serviceType
	 */
	function SELF( serviceType ) {
		this._service = SERVICE_PROVIDERS[serviceType] || this._badService;
	}

	/**
	 * Escape text to be used as HTML content (not safe for attributes).
	 *
	 * @private
	 * @param {string} text
	 * @return {string} HTML
	 */
	function htmlEscape( text ) {
		return text.replace( /[<&]/g, function ( char ) {
			if ( char === '<' ) {
				return '&lt;';
			} else if ( char === '&' ) {
				return '&amp;';
			}
		} );
	}

	/**
	 * Service provider chosen by config.
	 *
	 * @property {jQuery.Promise}
	 * @private
	 */
	SELF.prototype._service = null;

	/**
	 * Shorten given URL.
	 *
	 * @param {string} url URL to be shortened
	 * @return {string} HTML to display.
	 */
	SELF.prototype.shorten = function ( url ) {
		// FIXME: due to the way popover works, this gets called twice
		// we may want to consider short-term caching maybe, or some kind of debouncing?
		const urlDiv = 'url-shortener-id-' + $.now();
		$.when( this._service( url ) ).then( function ( resolved ) {
			$( '#' + urlDiv ).html( resolved );
		} );
		return '<div class="shortUrl" id="' + urlDiv + '">' +
			i18n.getMessage( 'wdqs-app-urlshortener-loading' ) + '</div>';
	};

	/**
	 * @private
	 * @param {string} url
	 * @return {string}
	 */
	SELF.prototype._badService = function ( url ) {
		return i18n.getMessage( 'wdqs-app-urlshortener-bad-service' );
	};

	/**
	 * @private
	 * @param {string} url
	 * @return {string} HTML
	 */
	SELF.prototype._getTinyUrl = function ( url ) {
		const TINYURL_API = '//tinyurl.com/api-create.php?url=';

		return '<iframe ' +
			'class="shortUrl" ' +
			'src="' + TINYURL_API + encodeURIComponent( url ) + '" ' +
			'referrerpolicy="origin" ' +
			'sandbox="" ' +
			'></iframe>';
	};

	/**
	 * @private
	 * @param {string} url
	 * @param {string} server
	 * @return {jQuery.Promise}
	 */
	SELF.prototype._getWikiShort = function ( url, server ) {
		const deferred = $.Deferred();
		$.ajax( {
			'url': 'https://' + server + '/w/api.php',
			'data': {
				'action': 'shortenurl',
				'format': 'json',
				'origin': '*',
				'url': url
			},
			'dataType': 'json',
			'method': 'POST'
		} ).done( function ( data ) {
			let text;
			if ( data && !data.error && data.shortenurl && data.shortenurl.shorturl ) {
				text = data.shortenurl.shorturl;
			} else {
				text = i18n.getMessage( 'wdqs-app-urlshortener-failed' );
			}
			const html = '<!DOCTYPE html><meta charset="utf-8"><pre>' + htmlEscape( text ) + '</pre>';
			const $element = $( '<iframe>' ).attr( {
				'class': 'shortUrl',
				'src': 'data:text/html;charset=utf-8,' + encodeURI( html ),
				'sandbox': ''
			} );
			deferred.resolve( $element );
		} ).fail( function () {
			deferred.resolve( i18n.getMessage( 'wdqs-app-urlshortener-failed' ) );
		} );
		return deferred;
	};

	return SELF;

}( jQuery ) );
