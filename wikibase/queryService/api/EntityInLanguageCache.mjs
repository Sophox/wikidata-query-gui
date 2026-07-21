export const EntityInLanguageCache = function () {
	'use strict';

	const cache = new Map();

	/**
	 * @param {string} key
	 * @param {string} language
	 * @return {string}
	 */
	function getCacheKey( key, language ) {
		return key + '_' + language;
	}

	return {
		/**
		 * @param {string} key
		 * @param {string} language
		 * @return {boolean}
		 */
		hasKeyInLanguage: function ( key, language ) {
			return cache.has( getCacheKey( key, language ) );
		},

		/**
		 * @param {string} key
		 * @param {string} language
		 * @param {*} value
		 */
		setKeyInLanguage: function ( key, language, value ) {
			cache.set( getCacheKey( key, language ), value );
		},

		/**
		 * @param {string} key
		 * @param {string} language
		 * @return {*}
		 */
		getKeyInLanguage: function ( key, language ) {
			return cache.get( getCacheKey( key, language ) );
		},

		/**
		 * @param {string[]} keys
		 * @param {string} language
		 * @return {Map}
		 */
		getDataForKeysInLanguage: function ( keys, language ) {
			return keys.reduce( function ( resultMap, key ) {
				resultMap.set( key, cache.get( getCacheKey( key, language ) ) );
				return resultMap;
			}, new Map() );
		}
	};

};
