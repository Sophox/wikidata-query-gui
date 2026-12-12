import { EntityInLanguageCache } from './EntityInLanguageCache.mjs';

export const Wikibase = ( function ( $ ) {
	'use strict';

	const API_ENDPOINT = 'https://www.wikidata.org/w/api.php';
	const LANGUAGE = 'en';

	const OSM_KNOWN_LABELS = {
		'osmm:type': 'object type',
		'osmm:version': 'object version',
		'osmm:loc': 'center point',
		'osmm:user': 'last edited by',
		'osmm:isClosed': 'is way an area or a line',
		'osmm:has': 'relation member',
		'osmm:changeset': 'changeset id'
	};

	/**
	 * @param {string} id prefixed OSM identifier, e.g. osmt:name
	 * @return {string} label, empty if the identifier is not an OSM one
	 */
	function getOsmLabel( id ) {
		if ( Object.prototype.hasOwnProperty.call( OSM_KNOWN_LABELS, id ) ) {
			return OSM_KNOWN_LABELS[id];
		}
		const match = /^(osmt|osmway|osmnode|osmrel):(.*)$/.exec( id );
		if ( !match ) {
			return '';
		}
		switch ( match[1] ) {
			case 'osmt':
				return match[2] + ' tag';
			case 'osmway':
				return 'way #' + match[2];
			case 'osmnode':
				return 'node #' + match[2];
			default:
				return 'relation #' + match[2];
		}
	}

	const SEARCH_ENTITES = {
		action: 'wbsearchentities',
		format: 'json',
		limit: 50,
		continue: 0,
		language: LANGUAGE,
		uselang: LANGUAGE
	};
	const QUERY_LANGUGES = {
		action: 'query',
		meta: 'siteinfo',
		format: 'json',
		siprop: 'languages'
	};
	const QUERY_ENTITIES_DATA = {
		action: 'wbgetentities',
		props: 'labels|descriptions',
		format: 'json',
		languages: LANGUAGE,
		languagefallback: '1'
	};
	const QUERY_LABELS = {
		action: 'wbgetentities',
		props: 'labels',
		format: 'json',
		languages: LANGUAGE,
		languagefallback: '1'
	};
	const QUERY_DATATYPE = {
		action: 'wbgetentities',
		props: 'datatype',
		format: 'json'
	};

	/**
	 * API for the Wikibase API
	 *
	 * @class wikibase.queryService.api.Wikibase
	 * @license GNU GPL v2+
	 *
	 * @author Jonas Kress
	 * @constructor
	 * @param {string} [endpoint="https://www.wikidata.org/w/api.php"]
	 * @param {string} [defaultLanguage]
	 */
	function SELF( endpoint, defaultLanguage ) {
		this._endpoint = endpoint || API_ENDPOINT;

		if ( defaultLanguage ) {
			this._language = defaultLanguage;
		}

		this._entitiesDataCache = EntityInLanguageCache();
	}

	/**
	 * @property {wikibase.queryService.api.EntityInLanguageCache}
	 * @private
	 */
	SELF.prototype._entitiesDataCache = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._endpoint = null;

	/**
	 * @property {string|null}
	 * @private
	 */
	SELF.prototype._language = null;

	/**
	 * Search an entity with using wbsearchentities
	 *
	 * @param {string} term search string
	 * @param {string} [type] entity type to search for
	 * @param {string} [language] of search string default:en
	 *
	 * @return {jQuery.Promise}
	 */
	SELF.prototype.searchEntities = function ( term, type, language ) {
		const query = SEARCH_ENTITES;
		query.search = term;

		if ( type ) {
			query.type = type;
		}
		if ( this._language || language ) {
			query.language = language || this._language;
			query.uselang = language || this._language;
		} else {
			query.language = LANGUAGE;
			query.uselang = LANGUAGE;
		}

		return this._query( query );
	};

	/**
	 * Get some data of entities with using wbgetentities
	 *
	 * @param {string[]} ids ids to search for
	 * @param {string} [language] of search string default:en
	 *
	 * @return {jQuery.Promise<Map>} Map with id as key and the api response as value
	 */
	SELF.prototype.getEntitiesData = function ( ids, language ) {
		const self = this;
		const lang = language || this._language;
		const uncachedIds = ids.filter( function ( id ) {
			return !self._entitiesDataCache.hasKeyInLanguage( id, lang );
		} );
		const deferred = $.Deferred();

		if ( uncachedIds.length !== 0 ) {
			const query = QUERY_ENTITIES_DATA;
			query.ids = uncachedIds.join( '|' );
			query.languages = lang;

			this._query( query ).then(
				function ( data ) {
					if ( data.entities ) {
						for ( const id in data.entities ) {
							self._entitiesDataCache.setKeyInLanguage( id, lang, data.entities[id] );
						}
						deferred.resolve( self._entitiesDataCache.getDataForKeysInLanguage( ids, lang ) );
					} else {
						deferred.reject();
					}
				}
			).catch( deferred.reject );
			return deferred.promise();
		}

		return deferred.resolve( this._entitiesDataCache.getDataForKeysInLanguage( ids, lang ) );
	};

	/**
	 * List of supported languages
	 *
	 * @return {jQuery.Promise}
	 */
	SELF.prototype.getLanguages = function () {
		return this._query( QUERY_LANGUGES );
	};

	/**
	 * Get labels for given entities
	 *
	 * @param {string|string[]} ids entity IDs
	 * @return {jQuery.Promise}
	 */
	SELF.prototype.getLabels = function ( ids ) {

		if ( typeof ids === 'string' ) {
			ids = [ ids ];
		}

		// Sophox: OpenStreetMap identifiers (osmnode:, osmt:, osmm:, ...) are not known to the OSM wiki's
		// Wikibase and are labeled locally. Real entity IDs (Q123, P12) are still looked up on the wiki.
		const osmEntities = {};
		const wikibaseIds = ids.filter( function ( id ) {
			const isWikibaseId = /^[PQ][0-9]+$/.test( id );
			if ( !isWikibaseId ) {
				osmEntities[id] = { labels: { en: { value: getOsmLabel( id ) } } };
			}
			return isWikibaseId;
		} );

		let result;
		if ( wikibaseIds.length > 0 ) {
			const query = QUERY_LABELS;
			query.ids = wikibaseIds.join( '|' );

			if ( this._language ) {
				query.languages = this._language;
			}

			result = this._query( query );
		} else {
			result = $.Deferred().resolve( { entities: {} } ).promise();
		}

		return result.then( function ( data ) {
			const entities = $.extend( {}, data && data.entities, osmEntities );
			return $.extend( {}, data, { entities } );
		} );
	};

	/**
	 * Get datatype of property
	 *
	 * @param {string} id property ID
	 * @return {jQuery.Promise}
	 */
	SELF.prototype.getDataType = function ( id ) {
		const query = QUERY_DATATYPE;
		const deferred = $.Deferred();

		query.ids = id;

		this._query( query ).done( function ( data ) {
			if ( data.entities && data.entities[id] && data.entities[id].datatype ) {
				deferred.resolve( data.entities[id].datatype );
			}
			deferred.reject();

		} ).fail( deferred.reject );

		return deferred.promise();
	};

	/**
	 * @private
	 * @param {Object} query
	 * @return {jQuery.Promise}
	 */
	SELF.prototype._query = function ( query ) {
		return $.ajax( {
			url: this._endpoint + '?origin=*&' + jQuery.param( query )
		} );
	};

	/**
	 * Set the default language
	 *
	 * @param {string} language of search string default:en
	 */
	SELF.prototype.setLanguage = function ( language ) {
		this._language = language;
	};

	return SELF;

}( jQuery ) );
