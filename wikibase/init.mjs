import { CONFIG } from './config.mjs';
import { Editor } from './queryService/ui/editor/Editor.mjs';
import { api as wikibaseQueryServiceApi } from './queryService/api/api.mjs';
import { i18n } from './queryService/ui/i18n/i18n.mjs';
import { TooltipRepository } from './queryService/ui/editor/tooltip/TooltipRepository.mjs';
import { Rdf as RdfHint } from './queryService/ui/editor/hint/Rdf.mjs';
import { TooltipRdf } from './queryService/ui/editor/tooltip/Rdf.mjs';
import { FormatterHelper } from './queryService/ui/resultBrowser/helper/FormatterHelper.mjs';
import { RdfNamespaces } from './queryService/RdfNamespaces.mjs';
import { App } from './queryService/ui/App.mjs';
import { QueryHelper } from './queryService/ui/queryHelper/QueryHelper.mjs';

( function ( $, CONFIG, moment ) {
	'use strict';

	$.when( CONFIG.getConfig(), $.ready ).then( function ( config ) {
		var lang = Cookies.get( 'lang' ) ? Cookies.get( 'lang' ) : config.language,
			banner = config.banners[config.bannerName] || null,
			app;

		function setExamplesHelpLink( url ) {
			$( 'a#examples-link' ).attr( 'href', url );
		}

		function setBrand( lang ) {
			$( '.navbar-brand img' ).attr( 'src', config.brand.logo );
			$( '.navbar-brand a > span' ).text( config.brand.title );
			document.title = config.brand.title;
			$( 'a#copyright-link' ).attr( 'href', config.brand.copyrightUrl );
			$( '#favicon' ).attr( 'href', config.brand.favicon );
			// Contacting using "?" means root query builder URL can't have any argument.
			// This should be changed once we support ES6 only and then we can simply use URL()
			$( '.query-builder-toggle' ).attr( 'href', config.api['query-builder'].server + '?' + $.param( { uselang: lang || 'en' } ) );
		}

		function setLogoutLink() {
			if ( config.logout ) {
				var $link = $( '<a id="logout" data-i18n="wdqs-app-logout">' ).attr( 'href', config.logout.url );
				var $entry = $( '<li>' ).append( $link );
				$( 'ul#right-navbar' ).append( $entry );
			}
		}

		function setLanguage( lang, save, callback ) {
			if ( save ) {
				Cookies.set( 'lang', lang );
			}

			$.i18n.debug = true;
			$.i18n().locale = lang;
			moment.locale( lang );

			$.when(
				config.i18nLoad( lang )
			).done( function () {
				$( '.wikibase-queryservice' ).i18n();
				$( '#keyboardShortcutHelpModal' ).i18n();

				if ( banner ) {
					$( '.' + banner.i18nKey ).i18n();
				}

				if ( config.bannerName === 'query-builder' ) {
					// If the query builder banner message exists, update the link to the correct
					// language of query builder
					$( '.wdqs-app-query-builder-banner-content a' ).attr(
						'href',
						$( '.query-builder-toggle' ).attr( 'href' )
					);
				}

				$( 'html' ).attr( { lang: lang, dir: $.uls.data.getDir( lang ) } );
				app.resizeNavbar();
				if ( callback ) {
					callback();
				}
			} );
		}

		setBrand( lang );
		setLogoutLink();
		FormatterHelper.initMoment();

		$( '#query-form' ).attr( 'action', config.api.sparql.uri );
		var api = new wikibaseQueryServiceApi.Wikibase( config.api.wikibase.uri, lang ),
			sparqlApi = new wikibaseQueryServiceApi.Sparql( config.api.sparql.uri, lang ),
			sparqlApiHelper = new wikibaseQueryServiceApi.Sparql( config.api.sparql.uri, lang ),
			querySamplesApi = new wikibaseQueryServiceApi.QuerySamples(
				lang,
				config.api.examples
			),
			codeSamplesApi = new wikibaseQueryServiceApi.CodeSamples(
				config.api.sparql.uri,
				config.location.root,
				config.location.index
			),
			shortenApi = new wikibaseQueryServiceApi.UrlShortener( config.api.urlShortener ),
			languageSelector = new i18n.LanguageSelector( $( '.uls-trigger' ), api, lang );

		setExamplesHelpLink( querySamplesApi.getExamplesPageUrl() );

		var isTopWindow = window.top === window;

		var tooltipRepository = TooltipRepository( api, lang, $ );
		var rdfHint = new RdfHint( api ),
			rdfTooltip = new TooltipRdf( tooltipRepository ),
			editor = new Editor( rdfHint, null, rdfTooltip, { focus: isTopWindow } );

		if ( config.prefixes ) {
			RdfNamespaces.addPrefixes( config.prefixes );
		}

		function afterLanguageChange() {
			editor.updatePlaceholder();
		}

		setLanguage( lang, false, afterLanguageChange );

		app = new App(
			$( '.wikibase-queryservice ' ),
			editor,
			new QueryHelper( api, sparqlApiHelper ),
			sparqlApi,
			querySamplesApi,
			api,
			codeSamplesApi,
			shortenApi,
			config.api['query-builder'].server,
			banner
		);

		languageSelector.setChangeListener( function ( lang ) {
			api.setLanguage( lang );
			sparqlApi.setLanguage( lang );
			sparqlApiHelper.setLanguage( lang );
			querySamplesApi.setLanguage( lang );
			tooltipRepository.setLanguage( lang );
			app.setLanguage( lang );
			setLanguage( lang, true, afterLanguageChange );
		} );

	} );

} )( jQuery, CONFIG, moment );
