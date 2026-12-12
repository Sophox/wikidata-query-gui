/* exported CONFIG */
export const CONFIG = ( function ( window, $ ) {
	'use strict';

	/**
	 * @return {string|null}
	 */
	function getUserLanguage() {
		const lang = ( navigator.languages && navigator.languages[0] ) ||
			navigator.language ||
			navigator.userLanguage;

		if ( lang && typeof lang === 'string' ) {
			return lang.split( '-' ).shift();
		}

		return null;
	}

	const presets = {
		language: getUserLanguage() || 'en',

		/**
		 * @param {string} lang
		 * @return {jQuery.Promise}
		 */
		i18nLoad: function ( lang ) {
			let loadFallbackLang = null;
			if ( lang !== this.language ) {
				// load default language as fallback language
				loadFallbackLang = $.i18n().load( 'i18n', this.language );
			}
			return $.when(
				loadFallbackLang,
				$.i18n().load( 'i18n', lang )
			);
		}
	};

	const hostname = window.location.hostname.toLowerCase();

	const isLocal = hostname === '' || hostname === 'localhost' || hostname === '127.0.0.1';

	if ( isLocal ) {
		// Override for local debugging
		presets.i18nLoad = function ( lang ) {
			return $.when(
				$.i18n().load( 'i18n', lang ),
				$.i18n().load( 'node_modules/jquery.uls/i18n', lang )
			);
		};
	}

	let deferred = $.Deferred();
	let defaultConfig;
	let customConfig;

	/**
	 * @return {Object}
	 */
	function getEffectiveConfig() {
		const config = $.extend( true, {}, presets, defaultConfig, customConfig );
		if ( isLocal && config.localOverrides ) {
			// Sophox: e.g. use the OSM dev server and OAuth client when served from localhost
			$.extend( true, config, config.localOverrides );
		}
		return config;
	}

	/**
	 * @param {Object} config
	 */
	function onDefaultConfigLoad( config ) {
		defaultConfig = config;
		if ( typeof defaultConfig !== 'undefined' && typeof customConfig !== 'undefined' ) {
			deferred.resolve( getEffectiveConfig() );
		}
	}

	/**
	 * @param {Object} config
	 */
	function onCustomConfigLoad( config ) {
		customConfig = config;
		if ( typeof defaultConfig !== 'undefined' && typeof customConfig !== 'undefined' ) {
			deferred.resolve( getEffectiveConfig() );
		}
	}

	/**
	 * @return {jQuery.Promise}
	 */
	function getConfig() {
		if ( deferred.state() === 'resolved' ) {
			return deferred.promise();
		}

		$.getJSON( './default-config.json' )
			.done( onDefaultConfigLoad )
			.fail( function ( jqXHR, textStatus, errorThrown ) {
				window.console.error( 'Failed loading default-config.json: ' + errorThrown );
				deferred.reject( 'Failed loading default-config.json: ' + errorThrown );
			} );

		$.getJSON( './custom-config.json' )
			.done( onCustomConfigLoad )
			.fail( function ( jqXHR, textStatus, errorThrown ) {
				if ( jqXHR.status === 404 ) {
					// It's ok for this to not exist
					onCustomConfigLoad( {} );
				} else if ( location.protocol === 'file:' && jqXHR.status === 0 ) {
					// WDQS UI is accessed via file://, but custom-config.json doesn't exist
					onCustomConfigLoad( {} );
				} else {
					window.console.error( 'Failed loading custom-config.json: ' + errorThrown );
					deferred.reject( 'Failed loading custom-config.json: ' + errorThrown );
				}
			} );

		return deferred.promise();
	}

	function reset() {
		deferred = $.Deferred();
		defaultConfig = undefined;
		customConfig = undefined;
	}

	return {
		getConfig,
		reset
	};

} )( window, jQuery );
