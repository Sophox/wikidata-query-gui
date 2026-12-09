/* exported CONFIG */
var CONFIG = ( function ( window, $ ) {
	'use strict';

	function getUserLanguage() {
		var lang = ( navigator.languages && navigator.languages[0] ) ||
			navigator.language ||
			navigator.userLanguage;

		if ( lang && typeof lang === 'string' ) {
			return lang.split( '-' ).shift();
		}

		return null;
	}

	var root = 'https://sophox.org/';

	var configDeploy = {
		language: getUserLanguage() || 'en',
		api: {
			osm: {
				version: '0.5',
				program: 'Sophox',
				baseurl: 'https://www.openstreetmap.org',
				apiurl: 'https://api.openstreetmap.org',
				// OAuth 2.0 app registered at https://www.openstreetmap.org/oauth2/applications
				// with redirect URI https://sophox.org/land.html and "read_prefs" + "write_api" permissions
				oauth2_client_id: 'bL2oiD7HFZjV9eWSjHHkRylCs27l7AYs0peStzpIxV0',
				oauth2_redirect_uri: root + 'land.html',
			},
			sparql: {
				uri: '/sparql',
				serviceuri: '/store'
			},
			wikibase: {
				uri: 'https://wiki.openstreetmap.org/w/api.php'
			}
		},
		i18nLoad: function( lang ) {
			var loadFallbackLang = null;
			if ( lang !== this.language ) {
				//load default language as fallback language
				loadFallbackLang = $.i18n().load( 'i18n', this.language );
			}
			return $.when(
					loadFallbackLang,
					$.i18n().load( 'i18n', lang )
				);
		},
		brand: {
			logo: 'logo.svg',
			title: 'OSM Sophox'
		},
		location: {
			root: root,
			index: root
		},
		showBirthdayPresents: new Date().getTime() >= Date.UTC( 2017, 10 - 1, 29 )
	};

	var hostname = window.location.hostname.toLowerCase();

	if ( hostname === '' || hostname === 'localhost' || hostname === '127.0.0.1' ) {
		// Override for local debugging
		return $.extend( true, {}, configDeploy, {
			api: {
				osm: {
					baseurl: 'https://master.apis.dev.openstreetmap.org',
					apiurl: 'https://master.apis.dev.openstreetmap.org',
					// OAuth 2.0 app registered at https://master.apis.dev.openstreetmap.org/oauth2/applications
					// with redirect URI http://127.0.0.1:8080/land.html (OSM allows plain http only for 127.0.0.1)
					oauth2_client_id: 'TODO_REGISTER_DEV_OSM_OAUTH2_CLIENT_ID',
					oauth2_redirect_uri: null,
				},
				sparql: {
					uri: 'http://sophox.localhost/sparql',
					serviceuri: 'http://sophox.localhost/store',
				}
			},
			i18nLoad: function( lang ) {
				return $.when(
						$.i18n().load( 'i18n', lang ),
						$.i18n().load( 'node_modules/jquery.uls/i18n', lang )
					);
			},
			brand: {
				title: 'Localhost'
			},
			location: {
				root: './',
				index: './index.html'
			},
			showBirthdayPresents: true
		} );
	}

	return configDeploy;

} )( window, jQuery );
