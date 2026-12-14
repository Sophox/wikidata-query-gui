import { api } from '../api/api.mjs';
import { ResultView } from './ResultView.mjs';
import { Actionbar } from './toolbar/ActionBar.mjs';
import { Banner } from './Banner.mjs';
import { RdfNamespaces } from '../RdfNamespaces.mjs';
import Cookies from '../../../node_modules/js-cookie/dist/js.cookie.mjs';

export const App = ( function ( $, window, _, moment ) {
	'use strict';

	const TRACKING_NAMESPACE = 'wikibase.queryService.ui.app.';
	const STATS_TRACKING_NAMESPACE = 'wikibase_queryService_ui_app_';
	const DEFAULT_QUERY_LABEL_SERVICE = 'SELECT * WHERE {  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],mul,en". } } LIMIT 100';
	const DEFAULT_QUERY = 'SELECT * WHERE { OPTIONAL { ?item rdfs:label ?label FILTER( LANG( ?label ) = "[AUTO_LANGUAGE]" ) } } LIMIT 100';

	const COOKIE_SHOW_QUERY_HELPER = 'query-helper-show';

	/**
	 * A ui application for the Wikibase query service
	 *
	 * @class wikibase.queryService.ui.App
	 * @license GNU GPL v2+
	 *
	 * @author Stanislav Malyshev
	 * @author Jonas Kress
	 * @constructor
	 *
	 * @param {jQuery} $element
	 * @param {wikibase.queryService.ui.editor.Editor} editor
	 * @param {wikibase.queryService.ui.queryHelper.QueryHelper} queryHelper
	 * @param {wikibase.queryService.api.Sparql} sparqlApi
	 * @param {wikibase.queryService.api.QuerySamples} querySamplesApi
	 * @param {wikibase.queryService.api.Wikibase} wikibaseApi
	 * @param {wikibase.queryService.api.CodeSamples} codeSamplesApi
	 * @param {wikibase.queryService.api.UrlShortener} shortUrlApi
	 * @param {string} queryBuilderUrl
	 * @param {object|null} banner Banner configuration from the (default or custom) config,
	 * with the properties (if set):
	 * @param {string} banner.default Default contents of the banner (HTML),
	 * before i18n has been loaded.
	 * @param {string} banner.storageKey Cookie name where to store
	 * whether the banner was dismissed previously.
	 * @param {string} banner.i18nKey Name of an i18n message with the banner contents (HTML).
	 * The message key is also reused as the class attribute of the banner element in the DOM.
	 */
	function SELF(
		$element,
		editor,
		queryHelper,
		sparqlApi,
		querySamplesApi,
		wikibaseApi,
		codeSamplesApi,
		shortUrlApi,
		queryBuilderUrl,
		banner
	) {
		this._$element = $element;
		this._editor = editor;
		this._queryHelper = queryHelper;
		this._sparqlApi = sparqlApi;
		this._querySamplesApi = querySamplesApi;
		this._wikibaseApi = wikibaseApi;
		this._codeSamplesApi = codeSamplesApi;
		this._shorten = shortUrlApi;
		this._queryBuilderUrl = queryBuilderUrl;
		this._banner = banner;

		this._init();
	}

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._$element = null;

	/**
	 * @property {wikibase.queryService.ui.ResultView}
	 * @private
	 */
	SELF.prototype._resultView = null;

	/**
	 * @property {wikibase.queryService.api.Sparql}
	 * @private
	 */
	SELF.prototype._sparqlApi = null;

	/**
	 * @property {wikibase.queryService.api.QuerySamples}
	 * @private
	 */
	SELF.prototype._querySamplesApi = null;

	/**
	 * @property {wikibase.queryService.api.Wikibase}
	 * @private
	 */
	SELF.prototype._wikibaseApi = null;

	/**
	 * @property {wikibase.queryService.api.CodeSamples}
	 * @private
	 */
	SELF.prototype._codeSamplesApi = null;

	/**
	 * @property {wikibase.queryService.ui.editor.Editor}
	 * @private
	 */
	SELF.prototype._editor = null;

	/**
	 * @property {wikibase.queryService.ui.queryHelper.QueryHelper}
	 * @private
	 */
	SELF.prototype._queryHelper = null;

	/**
	 * @property {boolean}
	 * @private
	 */
	SELF.prototype._isHistoryDisabled = false;

	/**
	 * @property {wikibase.queryService.api.Tracking}
	 * @private
	 */
	SELF.prototype._trackingApi = null;

	/**
	 * @property {wikibase.queryService.api.UrlShortener}
	 * @private
	 */
	SELF.prototype._shorten = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._queryBuilderUrl = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._originalDocumentTitle = null;

	/**
	 * @property {boolean}
	 * @private
	 */
	SELF.prototype._hasRunFirstQuery = false;

	/**
	 * @property {boolean}
	 * @private
	 */
	SELF.prototype._isQueryParsable = true;

	SELF.prototype._navbarLabelTexts = {};
	SELF.prototype._navbarLabelIDs = [ '#help-label', '#examples-label', '#tools-label', '#language-toggle' ];

	SELF.prototype._maximumWidthBeforeLineBroke = 0;
	SELF.prototype._languageSelectorDefaultWidth = 0;

	/**
	 * Initialize private members and call delegate to specific init methods
	 *
	 * @private
	 */
	SELF.prototype._init = function () {
		if ( !this._trackingApi ) {
			this._trackingApi = api.getTrackingServiceBasedOnGlobalContext();
		}

		if ( !this._resultView ) {
			this._resultView = new ResultView(
				this._sparqlApi,
				this._querySamplesApi,
				this._wikibaseApi,
				this._codeSamplesApi,
				this._shorten,
				this._editor,
				this._queryBuilderUrl
			);
		}

		this._track( 'init' );
		this._trackStats( 'init_total' );

		this._originalDocumentTitle = document.title;

		this._initApp();
		this._initEditor();
		this._initQueryHelper();
		this._initDataUpdated();
		// The OSM wiki's data items come from a poller that records its time: a few days old is still fine
		const wikiSubject = this._sparqlApi.getWikiUpdatedSubject && this._sparqlApi.getWikiUpdatedSubject();
		if ( wikiSubject ) {
			this._initDataUpdated( {
				selector: '.wikiDataUpdated',
				subject: wikiSubject,
				successWithin: 3 * 24 * 60 * 60,
				warningWithin: 7 * 24 * 60 * 60,
				icon: 'glyphicon-book',
				message: 'wdqs-app-footer-wiki-updated-ago'
			} );
		}
		this._initQuery();
		this._initRdfNamespaces();
		this._initHandlers();
		/*
		// Temporarily disabled as fix for T172728
		// TODO: re-enable once the problems are resolved
		$( window ).scroll( function () {
			var minScroll = $( '#query-box' ).offset().top + $( '#query-box' ).height() - $( window ).height();

			if ( minScroll + 100 < $( this ).scrollTop() && $( this ).scrollTop() > 1 ) {
				if (
					$( '#query-result' ).is( ':visible' ) &&
					$( document ).height() - $( '#query-box' ).height() > $( window ).height()
				) {
					$( '#query-box' ).hide( {
						duration: 500
					} );
				}
			} else {
				$( '#query-box' ).show( {
					duration: 100
				} );
			}
		} ); */
	};

	/**
	 * @private
	 */
	SELF.prototype._initApp = function () {
		const self = this;

		$( window ).keydown( function ( e ) {
			return self._keyboardShortcut( e );
		} );

		// add tooltip to dropdown
		$( '#display-button' ).tooltip();
		$( '#download-button' ).tooltip();
		$( '#link-button' ).tooltip();

		function onBannerDismiss() {
			$( '.navbar' ).css( 'border-top-width', '' );
		}

		/**
		 * @param {jQuery} banner
		 */
		function renderBanner( banner ) {
			$( 'body' ).prepend( banner );
			$( '.navbar' ).css( 'border-top-width', '0' );
		}

		// render the banner
		if ( this._banner ) {
			const bannerContent = $( '<span>' )
				.attr( 'data-i18n', '[html]' + this._banner.i18nKey )
				.addClass( this._banner.i18nKey )
				.html( this._banner.default );
			new Banner(
				this._banner.storageKey,
				renderBanner,
				onBannerDismiss,
				bannerContent,
				this._banner.type || null
			);
		}

		this._actionBar = new Actionbar( $( '.action-bar' ) );

		$( 'body' ).on( 'transitionend webkitTransitionEnd oTransitionEnd MSTransitionEnd', '.navbar-collapse', function ( event ) {
			if ( $( this ).hasClass( 'in' ) ) {
				// Normally this will not be called unless user is resizing browser with navbar hidden
				$( window ).trigger( 'resize' );
			}
		} );

		$( window ).on( 'resize', function () {
			self._toggleLabelOnResize();
			self._toggleBrandIconOnResize();
			self._updateQueryEditorSize();
		} );
	};

	SELF.prototype.resizeNavbar = function () {
		this._calculateNavBarWidth();
		this._calculateNavBarText();

		$( window ).trigger( 'resize' );

		// Hide navbar by default after getting sizes and texts
		$( '.navbar-collapse' ).removeClass( 'in' );

		this.resizableQueryHelper();
	};

	/**
	 * @private
	 */
	SELF.prototype._calculateNavBarWidth = function () {
		let totalLeftNavBarWidth = 0;
		$( '#left-navbar li' ).each( function () {
			totalLeftNavBarWidth += $( this ).width();
		} );
		// 30px here is .navbar-collapse's padding-left plus padding-right after collapse
		this._maximumWidthBeforeLineBroke = 30 + totalLeftNavBarWidth;

		this._languageSelectorDefaultWidth = $( '#language-toggle' ).outerWidth();
	};

	/**
	 * @private
	 */
	SELF.prototype._calculateNavBarText = function () {
		for ( const label of this._navbarLabelIDs ) {
			this._navbarLabelTexts[label] = $( label ).text();
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._toggleLabelOnResize = function ( e ) {
		// To prevent getting .position and .width when the navbar is hidden
		if ( !$( '.navbar-collapse' ).is( ':visible' ) ) {
			return;
		}

		// This is to find a fix value, to prevent the following code run repeatingly during resizing because of #right-navbar's left and width's change
		const languageLeft = $( '#right-navbar' ).position().left + $( '#right-navbar' ).width() - this._languageSelectorDefaultWidth;

		if ( languageLeft < this._maximumWidthBeforeLineBroke ) {
			for ( const label of this._navbarLabelIDs ) {
				const targetText = label === '#language-toggle' ? '&nbsp;' : '';
				$( label ).html( targetText );
			}
		} else {
			for ( const label of this._navbarLabelIDs ) {
				$( label ).text( this._navbarLabelTexts[label] );
			}
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._toggleBrandIconOnResize = function ( e ) {
		// Hide site name when the window width is way too small
		$( '.navbar-brand a span' ).css( 'vertical-align', 'middle' );
		if ( ( $( '.navbar-brand a span' ).position().top - $( '.navbar-brand a img' ).position().top ) > 30 ) {
			$( '.navbar-brand a span' ).css( 'opacity', 0 );
		} else {
			$( '.navbar-brand a span' ).css( 'opacity', 1 );
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._keyboardShortcut = function ( e ) {
		if ( ( e.ctrlKey || e.metaKey ) && e.key === 'Enter' ) {
			// e.metaKey is used for Mac (https://stackoverflow.com/a/21996827)
			$( 'button#execute-button' ).click();
			return false;
		}

		if ( ( e.ctrlKey || e.metaKey ) && e.key === 'Escape' && !$( 'button#cancel-button' ).prop( 'disabled' ) ) {
			// e.metaKey is used for Mac (https://stackoverflow.com/a/21996827)
			$( 'button#cancel-button' ).click();
			return false;
		}

		if ( $( document.activeElement ).is( 'textarea, input' ) ||
			$( document.activeElement ).hasClass( 'CodeMirror-code' ) ) {
			if ( e.key === 'Escape' ) {
				$( document.activeElement ).blur();
			}
			return;
		}

		if ( this._KeyboardShortcutKeys( e ) ) {
			return false;
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._KeyboardShortcutKeys = function ( e ) {

		if ( e.ctrlKey || e.metaKey || e.altKey ) {
			return false;
		}

		/* eslint-disable max-statements-per-line */
		const keys = {
			'?': function () { $( '#keyboardShortcutHelpModal' ).modal( 'toggle' ); },
			i: function () { $( '.CodeMirror textarea' ).focus(); },
			r: function () { $( '#query-result' ).find( 'a.item-link' ).first().focus(); },
			f: function () { $( 'a#query-helper-filter' ).focus(); },
			s: function () { $( 'a#query-helper-show' ).focus(); },
			m: function () { $( 'a#query-helper-limit' ).click(); },
			e: function () { if ( !$( '#QueryExamples' ).is( ':visible' ) ) { $( 'button#open-example' ).first().click(); } },
			h: function () { $( 'button#help-toggle' ).click(); },
			l: function () { $( 'a#language-toggle' ).click(); }
		};
		/* eslint-enable max-statements-per-line */

		if ( e.key in keys ) {
			keys[e.key]();
			return true;
		}

		return false;
	};

	/**
	 * @private
	 */
	SELF.prototype._initEditor = function () {
		const self = this;

		this._editor.fromTextArea( this._$element.find( '.queryEditor' )[0] );

		this._editor.registerCallback( 'change', function ( editor, changeObj ) {
			if ( changeObj.text[0] === ':' ) {
				const $help = $( '<a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/Special:MyLanguage/Wikidata:SPARQL_query_service/Wikidata_Query_Help/SPARQL_Editor#Code_Completion">' )
					.append( $.i18n( 'wdqs-app-footer-help' ) );
				self._toast( $help, 'wdqs-app-footer-help' );
			}
		} );

		// if(window.history.pushState) {//this works only in modern browser
		// this._editor.registerCallback( 'change', $.proxy( this._updateQueryUrl, this) );
		// }

		$( '#query-box .toolbar-top' ).css( { visibility: 'visible' } );
	};

	/**
	 * @private
	 */
	SELF.prototype.resizableQueryHelper = function () {
		$( '.query-helper' ).resizable( {
			handleSelector: '.splitter',
			resizeHeight: false,
			onDrag: this._updateQueryHelperMinWidth.bind( this ),
			onDragEnd: this._updateQueryEditorSize.bind( this ),
			resizeWidthFrom: ( document.dir === 'rtl' ) ? 'left' : 'right' // T189972
		} );
	};

	SELF.prototype._initQueryHelper = function () {
		const self = this;

		this._queryHelper.setChangeListener( function ( ve ) {
			self._editor.setValue( ve.getQuery() );

			_.debounce( function () {
				self._resultView.drawPreview( ve.getQuery() );
			}, 1000 )();
		} );
		this.resizableQueryHelper();
		if ( Cookies.get( COOKIE_SHOW_QUERY_HELPER ) === 'true' ) {
			$( '.query-helper' ).removeClass( 'query-helper-hidden' );
		}

		if ( this._editor ) {
			this._editor.registerCallback( 'change', _.debounce( function () {
				if ( self._editor.getValue() === self._queryHelper.getQuery() ) {
					return;
				}

				self._drawQueryHelper();
			}, 1500 ) );
		}

		$( '.query-helper' ).bind( 'DOMSubtreeModified', _.debounce( function () {
			self._updateQueryHelperMinWidth();
			self._updateQueryEditorSize();
		}, 100 ) );

		$( '.query-helper .panel-heading .close' ).click( function () {
			Cookies.remove( COOKIE_SHOW_QUERY_HELPER );
			self._hideQueryHelper();
			self._track( 'buttonClick.queryHelperTrigger.close' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'queryHelperTrigger', action: 'close' } );
			return false;
		} );

		$( '.query-helper-trigger' ).click( function () {
			const visible = $( '.query-helper' ).is( ':visible' );
			$( '.query-helper' ).toggleClass( 'query-helper-hidden', visible );
			Cookies.set( COOKIE_SHOW_QUERY_HELPER, !visible );
			self._updateQueryEditorSize();
			self._track( 'buttonClick.queryHelperTrigger.' + ( visible ? 'close' : 'open' ) );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'queryHelperTrigger', action: ( visible ? 'close' : 'open' ) } );
			return false;
		} );

		window.setTimeout( $.proxy( this._drawQueryHelper, this ), 500 );
	};

	SELF.prototype._hideQueryHelper = function () {
		$( '.query-helper' ).addClass( 'query-helper-hidden' );
		this._updateQueryEditorSize();
	};

	/**
	 * @param {boolean} parsable
	 * @private
	 */
	SELF.prototype._setParsable = function ( parsable ) {
		this._isQueryParsable = parsable;
		$( '#format-button' ).toggleClass( 'disabled', !parsable );
	};

	SELF.prototype._drawQueryHelper = function () {
		try {
			const defaultQuery = this._sparqlApi.isBlazegraphCompatible() ? DEFAULT_QUERY_LABEL_SERVICE : DEFAULT_QUERY;
			this._queryHelper.setQuery( this._editor.getValue() || defaultQuery );
			this._queryHelper.draw( $( '.query-helper .panel-body' ) );
			$( '.query-helper' ).css( 'min-width', '' );
			this._setParsable( true );
		} catch ( e ) {
			// Temporarily disabled due to T171935
			// TODO: Re-enable when handling of WITH is fixed
			// this._editor.highlightError( e.message );
			this._setParsable( false );
			window.console.error( e );
		}
		const storedValue = this._editor.getStoredValue();
		const currentValue = this._editor.getValue();
		if ( !storedValue || storedValue.toString() === currentValue.toString() ) {
			// nothing to restore
			$( '#restore-button' ).addClass( 'disabled' );
		} else {
			$( '#restore-button' ).removeClass( 'disabled' );
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._updateQueryHelperMinWidth = function () {
		const $queryHelper = $( '.query-helper' );
		const $tables = $queryHelper.find( 'table' );
		const tableWidth = _.max( _.map(
			$tables,
			function ( e ) {
				return $( e ).width();
			}
		) );
		if ( tableWidth > $queryHelper.width() ) {
			$queryHelper.css(
				'min-width',
				Math.min(
					tableWidth + $tables.offset().left - $queryHelper.offset().left,
					$( window ).width() * 0.5
				)
			);
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._updateQueryEditorSize = function () {
		if ( this._editor ) {
			// set CodeMirror width to container width determined by Flex
			this._editor._editor.setSize( 0, null ); // unset width so container width is unaffected by CodeMirror
			this._editor._editor.setSize( $( '.query-editor-container' ).width(), null ); // set width to container width
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._initRdfNamespaces = function () {
		const container = $( '.namespace-shortcuts' );
		const namespaces = RdfNamespaces.NAMESPACE_SHORTCUTS;

		container.click( function ( e ) {
			e.stopPropagation();
		} );

		// add namespaces to dropdowns
		for ( const category in namespaces ) {
			if ( !this._sparqlApi.isBlazegraphCompatible() &&
				category === 'Blazegraph'
			) {
				continue;
			}

			const select = $( '<select>' ).attr( 'class', 'form-control' ).append(
				$( '<option>' ).text( category ) ).appendTo( container );
			for ( const ns in namespaces[category] ) {
				select.append(
					$( '<option>' ).text( ns ).attr( 'value', namespaces[category][ns] )
				);
			}
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._initQuery = function () {
		if ( window.location.hash !== '' ) {
			if ( location.hash.startsWith( '#result#' ) ) {
				location.hash = location.hash.replace( '#result#', '#' );
			}

			this._isHistoryDisabled = true;
			this._editor.setValue( decodeURIComponent( window.location.hash.substr( 1 ) ) );
			this._editor.refresh();
			this._isHistoryDisabled = false;
			this._updateTitle();
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._initDataUpdated = function ( options ) {
		const self = this;
		// Which badge, whose time, how old is still green or yellow (seconds), the glyph and the popover message
		options = Object.assign( {
			selector: '.dataUpdated',
			subject: undefined,
			successWithin: 60 * 2,
			warningWithin: 60 * 15,
			icon: 'glyphicon-refresh',
			message: 'wdqs-app-footer-updated-ago'
		}, options );
		const $label = $( options.selector );

		// What the last answer said: { title, text } on success, { failed: true } if the service did not answer
		let status = null;
		let request = null;
		let isHovering = false;

		const isShown = function () {
			const popover = $label.data( 'bs.popover' );
			return !!popover && popover.tip().hasClass( 'in' );
		};

		// The popover is created once; its title and content are read from `status` whenever it is shown
		$label.popover( {
			html: true,
			animation: false,
			trigger: 'manual',
			placement: 'top',
			title: function () {
				return status && status.title || '';
			},
			content: function () {
				if ( !status || status.failed ) {
					return '[unable to connect]';
				}
				return $.i18n( options.message, '<span class="badge">' + status.text + '</span>' );
			}
		} );

		const showPopover = function () {
			if ( isHovering && status ) {
				$label.popover( 'show' );
			}
		};

		// One request updates both the badge and the popover
		const updateDataStatus = function () {
			if ( request ) {
				return request;
			}

			const current = self._sparqlApi.queryDataUpdatedTime( options.subject );
			request = current;

			current.done( function ( time, difference ) {
				let labelClass = 'list-group-item-danger';
				if ( difference <= options.successWithin ) {
					labelClass = 'list-group-item-success';
				} else if ( difference <= options.warningWithin ) {
					labelClass = 'list-group-item-warning';
				}

				status = {
					title: time,
					text: moment.duration( -difference, 'seconds' ).humanize( true )
				};
				$label.html( $( '<a>' ).addClass( 'glyphicon badge ' + options.icon + ' ' + labelClass ).html( ' ' ) );
			} ).fail( function () {
				status = { failed: true };
			} ).always( function () {
				request = null;
				// The answer may arrive after the pointer has already settled on the icon
				showPopover();
			} );

			return current;
		};

		updateDataStatus();

		window.setInterval( updateDataStatus, 10 * 60 * 1000 );

		$label.on( 'mouseenter', function () {
			isHovering = true;
			// Show the last answer at once, if there is one; the new answer replaces it when it arrives.
			// Without an answer yet, the popover appears as soon as it is in, for as long as the pointer is still here.
			showPopover();
			updateDataStatus();
		} ).on( 'mouseleave', function () {
			isHovering = false;
			if ( isShown() ) {
				$label.popover( 'hide' );
			}
		} );
	};

	/**
	 * @private
	 */
	SELF.prototype._isEmptyQuery = function () {
		if ( this._editor.getValue() === '' ) {
			return true;
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._initHandlers = function () {
		const self = this;
		$( '#query-form' ).submit( $.proxy( this._handleQuerySubmit, this ) );
		$( '#cancel-button' ).on( 'click', $.proxy( this._handleQueryCancel, this ) );
		$( '.namespace-shortcuts' ).on( 'change', 'select',
			$.proxy( this._handleNamespaceSelected, this ) );

		$( '.addPrefixes' ).click( function () {
			const standardPrefixes = RdfNamespaces.STANDARD_PREFIXES;
			const prefixes = Object.values( standardPrefixes ).join( '\n' );

			self._editor.prepandValue( prefixes + '\n\n' );
			self._track( 'buttonClick.addPrefixes' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'addPrefixes' } );
		} );

		$( '#format-button' ).click( function () {
			self._drawQueryHelper();
			if ( self._isQueryParsable ) {
				self._editor.setValue( self._queryHelper.getQuery() );
			}
			self._track( 'buttonClick.standardizeFormat' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'standardizeFormat' } );
		} );

		$( '[data-target="#QueryExamples"]' ).click( function () {
			self._track( 'buttonClick.examples' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'examples' } );
		} );

		$( '#clear-button' ).click( function () {
			self._editor.setValue( '' );
			self._drawQueryHelper();
			self._track( 'buttonClick.clear' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'clear' } );
		} );

		$( '.restore' ).click( function ( e ) {
			self._track( 'buttonClick.restore' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'restore' } );
			e.preventDefault();
			self._editor.restoreValue();
			self._drawQueryHelper();
		} );

		$( '.fullscreen-toggle' ).click( function ( e ) {
			self._track( 'buttonClick.fullscreen' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'fullscreen' } );
			e.preventDefault();
			self._toggleFullscreen();
		} );

		$( window ).on( 'popstate', $.proxy( this._initQuery, this ) );

		this._initPopovers();
	};

	/**
	 * @private
	 */
	SELF.prototype._toggleFullscreen = function () {
		if ( document.fullscreenElement || document.mozFullScreenElement ||
				document.webkitIsFullScreen || document.msFullscreenElement ) {
			if ( document.exitFullscreen ) {
				document.exitFullscreen();
			} else if ( document.msExitFullscreen ) {
				document.msExitFullscreen();
			} else if ( document.mozCancelFullScreen ) {
				document.mozCancelFullScreen();
			} else if ( document.webkitExitFullscreen ) {
				document.webkitExitFullscreen();
			}
		} else {
			let el = document.documentElement;

			if ( el.requestFullscreen ) {
				el.requestFullscreen();
			} else if ( el.msRequestFullscreen ) {
				el = document.body; // overwrite the element (for IE)
				el.msRequestFullscreen();
			} else if ( el.mozRequestFullScreen ) {
				el.mozRequestFullScreen();
			} else if ( el.webkitRequestFullscreen ) {
				el.webkitRequestFullScreen();
			}
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._initPopovers = function () {
		const self = this;

		$( '.shortUrlTrigger.query' ).clickover( {
			'placement': 'right',
			'global_close': true,
			'html': true,
			'sanitize': false,
			'content': function () {
				self._updateQueryUrl();
				return self._shorten.shorten( window.location.href );
			}
		} ).click( function () {
			self._track( 'buttonClick.shortUrlQuery' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'shortUrlQuery' } );
		} );

		$( '.embed.result' ).clickover( {
			'placement': 'left',
			'global_close': true,
			'html': true,
			'content': function () {
				self._updateQueryUrl();

				let b = '';
				if ( self._selectedResultBrowser ) {
					b = '#defaultView:' + self._selectedResultBrowser + '\n';
					b = encodeURIComponent( b );
				}
				const $link = $( '<a>' )
					.attr( 'href', 'embed.html#' + b + window.location.hash.substring( 1 ) );
				const $html = $( '<textarea>' ).text(
					'<iframe ' +
						'style="width: 80vw; height: 50vh; border: none;" ' +
						'src="' + $link[0].href + '" ' +
						'referrerpolicy="origin" ' +
						'sandbox="allow-scripts allow-same-origin allow-popups" ' +
						'></iframe>'
				).click( function () {
					$html.select();
				} );

				return $html;
			}
		} ).click( function () {
			self._track( 'buttonClick.embedResult' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'embedResult' } );
		} );
	};

	/**
	 * @private
	 */
	SELF.prototype._handleQuerySubmit = function ( e ) {
		e.preventDefault();

		this._track( 'buttonClick.execute' );
		this._trackStats( 'buttonClick_total', 1, 'c', { name: 'execute' } );

		if ( !this._hasRunFirstQuery ) {
			this._track( 'firstQuery' );
			this._trackStats( 'firstQuery_total' );
			this._hasRunFirstQuery = true;
		}

		if ( this._isEmptyQuery() ) {
			this._showEmptyQueryError();
			return;
		}

		this._editor.save();
		this._updateQueryUrl();
		this._updateTitle();
		this._runQuery();
	};

	/**
	 * @private
	 */
	SELF.prototype._runQuery = function () {
		const self = this;

		$( '#execute-button' ).prop( 'disabled', true );
		$( '#empty-query-error' ).hide();
		$( '#cancel-button' ).prop( 'disabled', false );
		this._resultView.draw( this._editor.getValue() ).catch( function ( error ) {
			try {
				if ( self._sparqlApi.isBlazegraphCompatible() ) {
					self._editor.highlightError( error );
				} else {
					// QLever positions count against the rewritten query, so mark the token
					self._editor.highlightErrorToken( self._sparqlApi.getError().token );
				}
			} catch ( err ) {
				// ignore
			}
		} ).then( function () {
			$( '#execute-button' ).prop( 'disabled', false );
			$( '#cancel-button' ).prop( 'disabled', true );
		} );
	};

	/**
	 * @private
	 */
	SELF.prototype._showEmptyQueryError = function () {
		$( '#query-result, #query-error, .label-danger' ).hide();
		$( '#empty-query-error' ).show();
		$( '#execute-button' ).prop( 'disabled', false );
	};

	/**
	 * @private
	 */
	SELF.prototype._handleQueryCancel = function ( e ) {
		e.preventDefault();
		this._track( 'buttonClick.cancel' );
		this._trackStats( 'buttonClick_total', 1, 'c', { name: 'cancel' } );

		$( '#cancel-button' ).prop( 'disabled', true );
		this._resultView.cancel();
		$( '#execute-button' ).prop( 'disabled', false );
	};

	/**
	 * @private
	 */
	SELF.prototype._handleNamespaceSelected = function ( e ) {
		const uri = e.target.value;
		const current = this._editor.getValue();

		if ( !current.includes( '<' + uri + '>' ) ) {
			const ns = $( e.target ).find( ':selected' ).text();
			this._editor.setValue( 'PREFIX ' + ns + ': <' + uri + '>\n' + current );
		}

		// reselect group label
		e.target.selectedIndex = 0;
	};

	/**
	 * @private
	 */
	SELF.prototype._updateQueryUrl = function () {
		if ( this._isHistoryDisabled ) {
			return;
		}

		const hash = encodeURIComponent( this._editor.getValue() )
			.replace( /[!'()*]/g, function ( c ) {
				return '%' + c.charCodeAt( 0 ).toString( 16 );
			} );

		if ( window.location.hash !== hash ) {
			if ( window.history.pushState ) {
				window.history.pushState( null, null, '#' + hash );
			} else {
				window.location.hash = hash;
			}
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._updateTitle = function () {
		const title = this._editor.getValue().match( /#title:(.*)/ );

		if ( title && title[ 1 ] ) {
			document.title = title[ 1 ] + ' - ' + this._originalDocumentTitle;
		} else {
			document.title = this._originalDocumentTitle;
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._toast = function ( $el, id ) {
		const cookie = 'hide-toast-' + id;
		if ( Cookies.get( cookie ) ) {
			return;
		}

		$.toast( {
			loader: false,
			stack: 1,
			text: $el[0].outerHTML,
			afterShown: function () {
				$( '.close-jq-toast-single' ).click( function () {
					Cookies.set( cookie, true );
				} );
			}
		} );
	};

	/**
	 * @private
	 */
	SELF.prototype._track = function ( metricName, value, valueType ) {
		this._trackingApi.track( TRACKING_NAMESPACE + metricName, value, valueType );
	};

	/**
	 * @private
	 */
	SELF.prototype._trackStats = function ( metricName, value, valueType, labels ) {
		this._trackingApi.trackStats(
			STATS_TRACKING_NAMESPACE + metricName,
			value || 1,
			valueType || 'c',
			labels || {}
		);
	};

	/** @param {string} language */
	SELF.prototype.setLanguage = function ( language ) {
		this._resultView.setLanguage( language );
	};

	return SELF;

}( jQuery, window, _, moment ) );
