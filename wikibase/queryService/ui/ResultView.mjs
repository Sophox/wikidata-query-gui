import { api } from '../api/api.mjs';
import { Actionbar } from './toolbar/ActionBar.mjs';
import { SparqlQuery } from './queryHelper/SparqlQuery.mjs';
import { i18n } from '../ui/i18n/i18n.mjs';
import { QueryExampleDialog } from '../ui/dialog/QueryExampleDialog.mjs';
import { CodeExample } from '../ui/dialog/CodeExample.mjs';
import { ResultBrowser } from './resultBrowser/resultBrowser.mjs';
import { RdfNamespaces } from '../RdfNamespaces.mjs';
import { Options } from '../ui/resultBrowser/helper/Options.mjs';

export const ResultView = ( function ( $, download, window ) {
	'use strict';

	const PREVIEW_TIMEOUT = 1000;
	const RAWGRAPHS_BASE_URL = 'http://wikidata.rawgraphs.io/?url=';
	const PREVIEW_LIMIT = 20;

	/**
	 * A result view for sparql queries
	 *
	 * @class wikibase.queryService.ui.ResultView
	 * @license GNU GPL v2+
	 *
	 * @author Jonas Kress
	 * @constructor
	 *
	 * @param {wikibase.queryService.api.Sparql} sparqlApi
	 * @param {wikibase.queryService.api.QuerySamples} querySamplesApi
	 * @param {wikibase.queryService.api.Wikibase} wikibaseApi
	 * @param {?wikibase.queryService.api.CodeSamples} codeSamplesApi
	 * @param {wikibase.queryService.api.UrlShortener} shortUrlApi
	 * @param {wikibase.queryService.ui.editor.Editor} [editor]
	 * @param {string} queryBuilderUrl
	 */
	function SELF(
		sparqlApi,
		querySamplesApi,
		wikibaseApi,
		codeSamplesApi,
		shortUrlApi,
		editor,
		queryBuilderUrl
	) {
		this._sparqlApi = sparqlApi;
		this._querySamplesApi = querySamplesApi;
		this._wikibaseApi = wikibaseApi;
		this._codeSamplesApi = codeSamplesApi;
		this._shorten = shortUrlApi;
		this._editor = editor || null;
		this._queryBuilderUrl = queryBuilderUrl;

		this._init();
	}

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._query = null;

	/**
	 * @property {wikibase.queryService.ui.queryHelper.SparqlQuery}
	 * @private
	 */
	SELF.prototype._sparqlQuery = null;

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
	 * @property {?wikibase.queryService.api.CodeSamples}
	 * @private
	 */
	SELF.prototype._codeSamplesApi = null;

	/**
	 * @property {?wikibase.queryService.ui.editor.Editor}
	 * @private
	 */
	SELF.prototype._editor = null;

	/**
	 * @property {wikibase.queryService.api.UrlShortener}
	 * @private
	 */
	SELF.prototype._shorten = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._selectedResultBrowser = null;

	/**
	 * @property {wikibase.queryService.ui.toolbar.Actionbar}
	 * @private
	 */
	SELF.prototype._actionBar = null;

	/**
	 * @property {wikibase.queryService.api.Tracking}
	 * @private
	 */
	SELF.prototype._trackingApi = null;

	/**
	 * @property {boolean}
	 * @private
	 */
	SELF.prototype._hasRunFirstQuery = false;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._queryBuilderUrl = null;

	/**
	 * @property {Object}
	 * @private
	 */
	SELF.prototype._resultBrowsers = {
		Table: {
			icon: 'glyphicon-th-list',
			label: [ 'wdqs-app-resultbrowser-table', 'Table' ],
			class: 'TableResultBrowser',
			object: null,
			$element: null
		},
		ImageGrid: {
			icon: 'glyphicon-picture',
			label: [ 'wdqs-app-resultbrowser-image-grid', 'Image grid' ],
			class: 'ImageResultBrowser',
			object: null,
			$element: null
		},
		Polestar: {
			icon: 'glyphicon-certificate',
			label: [ 'wdqs-app-resultbrowser-graph-builder', 'Graph builder' ],
			class: 'PolestarResultBrowser',
			object: null,
			$element: null
		},
		Editor: {
			icon: 'glyphicon-map-marker',
			label: [ 'sophox-app-resultbrowser-editor', 'Map Editor' ],
			class: 'EditorResultBrowser',
			object: null,
			$element: null
		},
		Map: {
			icon: 'glyphicon-map-marker',
			label: [ 'wdqs-app-resultbrowser-map', 'Map' ],
			class: 'CoordinateResultBrowser',
			object: null,
			$element: null
		},
		LineChart: {
			icon: 'fa-line-chart',
			label: [ 'wdqs-app-resultbrowser-line-chart', 'Line chart' ],
			class: 'LineChartResultBrowser',
			object: null,
			$element: null,
			supportsSvgDownload: true
		},
		BarChart: {
			icon: 'glyphicon-stats',
			label: [ 'wdqs-app-resultbrowser-bar-chart', 'Bar chart' ],
			class: 'BarChartResultBrowser',
			object: null,
			$element: null,
			supportsSvgDownload: true
		},
		ScatterChart: {
			icon: 'glyphicon-equalizer',
			label: [ 'wdqs-app-resultbrowser-scatter-chart', 'Scatter chart' ],
			class: 'ScatterChartResultBrowser',
			object: null,
			$element: null,
			supportsSvgDownload: true
		},
		AreaChart: {
			icon: 'fa-area-chart',
			label: [ 'wdqs-app-resultbrowser-area-chart', 'Area chart' ],
			class: 'AreaChartResultBrowser',
			object: null,
			$element: null,
			supportsSvgDownload: true
		},
		BubbleChart: {
			icon: 'glyphicon-tint',
			label: [ 'wdqs-app-resultbrowser-bubble-chart', 'Bubble chart' ],
			class: 'BubbleChartResultBrowser',
			object: null,
			$element: null,
			supportsSvgDownload: true
		},
		TreeMap: {
			icon: 'glyphicon-th',
			label: [ 'wdqs-app-resultbrowser-tree-map', 'Tree map' ],
			class: 'TreeMapResultBrowser',
			object: null,
			$element: null
		},
		Tree: {
			icon: 'glyphicon-tree-conifer',
			label: [ 'wdqs-app-resultbrowser-tree', 'Tree' ],
			class: 'TreeResultBrowser',
			object: null,
			$element: null
		},
		Timeline: {
			icon: 'glyphicon-calendar',
			label: [ 'wdqs-app-resultbrowser-timeline', 'Timeline' ],
			class: 'TimelineResultBrowser',
			object: null,
			$element: null
		},
		Dimensions: {
			icon: 'glyphicon-random',
			label: [ 'wdqs-app-resultbrowser-dimensions', 'Dimensions' ],
			class: 'MultiDimensionResultBrowser',
			object: null,
			$element: null,
			supportsSvgDownload: true
		},
		Graph: {
			icon: 'glyphicon-retweet',
			label: [ 'wdqs-app-resultbrowser-graph', 'Graph' ],
			class: 'GraphResultBrowser',
			object: null,
			$element: null
		}
	};

	/**
	 * @property {string}
	 * It gets overridden by embedInit.js
	 */
	SELF.prototype.trackingNamespace = 'wikibase.queryService.ui.index.';

	/**
	 * @property {string}
	 * It gets overridden by embedInit.js
	 */
	SELF.prototype.statsTrackingNamespace = 'wikibase_queryService_ui_index_';

	/**
	 * Initialize private members and call delegate to specific init methods
	 *
	 * @private
	 */
	SELF.prototype._init = function () {
		// Deployments can hide result views, see `disabledResultBrowsers` in the config
		this._resultBrowsers = Object.fromEntries(
			Object.entries( this._resultBrowsers ).filter( ( [ key ] ) => !SELF.disabledResultBrowsers.includes( key ) )
		);

		if ( !this._trackingApi ) {
			this._trackingApi = api.getTrackingServiceBasedOnGlobalContext();
		}

		this._actionBar = new Actionbar( $( '.action-bar' ) );

		this._sparqlQuery = new SparqlQuery();

		this._internationalizeCharts();

		this._initResultBrowserMenu();
		this._initExamples();
		this._initCodeExamples();
		this._initQueryLinkPopover();
		this._initHandlersDownloads();
	};

	/**
	 * @private
	 */
	SELF.prototype._internationalizeCharts = function () {
		$.each( this._resultBrowsers, function ( key, chart ) {
			const i18nKey = chart.label[0];
			const fallback = chart.label[1];

			chart.label = i18n.getMessage( i18nKey, fallback );
		} );
	};

	/**
	 * @private
	 */
	SELF.prototype._initResultBrowserMenu = function () {
		$.each( this._resultBrowsers, function ( key, b ) {
			const $element = $( '<li class="result-browser-item"><a class="result-browser" href="#">' +
					'<span class="toolbar-label">' + b.label + ' ' + '</span>' + '<span class="toolbar-icon ' + b.icon.split( '-', 1 )[0] + ' ' + b.icon + '"></span>' +
					'</a></li>' );
			$element.appendTo( $( '#result-browser-menu' ) );
			b.$element = $element;
		} );
	};

	/**
	 * Render a given SPARQL query
	 *
	 * @param {string} query
	 * @return {JQuery.Promise}
	 */
	SELF.prototype.draw = function ( query ) {
		const self = this;
		const deferred = $.Deferred();

		this._query = query;

		this._actionBar.show( 'wdqs-action-query', '', 'info', 100 );

		$( '#query-result' ).empty().hide();
		$( '.result' ).hide();
		$( '#query-error' ).hide();

		this._sparqlApi.query( query )
			.done( function () {
				self._handleQueryResult();
				deferred.resolve();
			} )
			.fail( function () {
				const error = self._handleQueryError();
				deferred.reject( error );
			} );

		return deferred.promise();
	};

	/**
	 * Render a given SPARQL query
	 */
	SELF.prototype.cancel = function () {
		const request = this._sparqlApi.getRequest();
		request.abort();

		this._actionBar.show( 'wdqs-action-stop-query', '', 'default', false );

		$( '#query-result' ).empty().hide();
		$( '.result' ).hide();
		$( '#query-error' ).hide();
	};

	/**
	 * Render a preview of the given SPARQL query
	 *
	 * @param {string} query
	 * @return {JQuery.Promise}
	 */
	SELF.prototype.drawPreview = function ( query ) {
		const self = this;
		const deferred = $.Deferred();
		const prefixes = RdfNamespaces.ALL_PREFIXES;
		const previousQueryString = this._sparqlQuery.getQueryString();

		this._query = query;
		this._sparqlQuery.parse( query, prefixes );
		this._sparqlQuery.setLimit( PREVIEW_LIMIT );

		if ( previousQueryString === this._sparqlQuery.getQueryString() ) {
			return deferred.reject().promise();
		}

		$( '#query-result' ).empty().hide();
		$( '.result' ).hide();
		$( '#query-error' ).hide();
		this._actionBar.hide();

		this._sparqlApi.query( this._sparqlQuery.getQueryString(), PREVIEW_TIMEOUT )
			.done( function () {
				self._handleQueryResult();
				deferred.resolve();
				window.setTimeout( function () {
					self._actionBar.show( 'wdqs-action-preview', '', 'default' );
				}, 200 );
			} )
			.fail( function () {
				deferred.reject();
			} );

		return deferred.promise();
	};

	/**
	 * @private
	 */
	SELF.prototype._handleQueryError = function () {
		$( '#execute-button' ).prop( 'disabled', false );

		const error = this._sparqlApi.getError();
		let errorMessageKey = null;
		const codes = this._sparqlApi.ERROR_CODES;

		switch ( error.code ) {
			case codes.TIMEOUT:
				errorMessageKey = 'wdqs-action-timeout';
				break;
			case codes.MALFORMED:
				errorMessageKey = 'wdqs-action-malformed-query';
				break;
			case codes.SERVER:
				errorMessageKey = 'wdqs-action-server-error';
				break;
			default:
				errorMessageKey = 'wdqs-action-unknow-error';
				break;
		}

		if ( error.debug ) {
			$( '#query-error' ).html( $( '<pre>' ).text( error.debug ) ).show();
		}

		this._actionBar.show( errorMessageKey || '', error.message || '', 'danger' );
		this._track( 'result.error.' + ( errorMessageKey || 'unknown' ) );
		this._trackStats( 'result_error_total', { errorKey: errorMessageKey || 'unknown' } );
		return error.debug === undefined ? '' : error.debug;
	};

	/**
	 * @private
	 */
	SELF.prototype._handleQueryResult = function () {
		const api = this._sparqlApi;

		$( '#response-summary' ).text(
			i18n.getMessage(
				'wdqs-app-resultbrowser-response-summary',
				'$1 results in $2&nbsp;ms',
				[ api.getResultLength(), api.getExecutionTime() ]
			).replace( /&nbsp;/g, '\xA0' )
		);
		$( '.result' ).show();

		$( '#execute-button' ).prop( 'disabled', false );
		const uri = api.getQueryUri();
		$( '.queryUri' ).attr( 'href', uri );
		$( '.rawGraphsUri' ).attr( 'href', RAWGRAPHS_BASE_URL + uri );

		const defaultBrowser = this._createResultBrowsers( api.getResultRawData() );
		this._drawResult( defaultBrowser );
		this._selectedResultBrowser = null;

		this._track( 'result.resultLength', api.getResultLength() );
		this._trackStats( 'result_resultLength_total', api.getResultLength() );
		this._track( 'result.executionTime', api.getExecutionTime(), 'ms' );
		this._trackStats( 'result_executionTime_seconds', api.getExecutionTime(), 'ms' );
		this._track( 'result.received.success' );
		this._trackStats( 'result_received_success_total' );

		return false;
	};

	/**
	 * @private
	 * @return {Object} default result browser
	 */
	SELF.prototype._createResultBrowsers = function ( resultData ) {
		const self = this;

		const browserOptions = this._getBrowserOptions();
		let defaultBrowser = null;

		if ( browserOptions.defaultName !== null ) {
			this._track( 'result.browser.' + browserOptions.defaultName );
			this._trackStats( 'result_browser_total', 1, 'c', { name: browserOptions.defaultName } );
		} else {
			this._track( 'result.browser.default' );
			this._trackStats( 'result_browser_total', 1, 'c', { name: 'default' } );
		}

		// instantiate
		$.each( this._resultBrowsers, function ( key, b ) {
			const instance = new ResultBrowser[b.class]();
			instance.setSparqlApi( self._sparqlApi );

			if ( browserOptions.defaultName === key ) {
				self._setSelectedDisplayType( b );
				self._setSvgDownloadVisibility( b );
				defaultBrowser = instance;
			}

			if ( browserOptions.optionsMap.has( key ) ) {
				const options = new Options(
					browserOptions.optionsMap.get( key )
				);
				instance.setOptions( options );
			}

			b.object = instance;
		} );
		if ( defaultBrowser === null ) {
			const b = this._resultBrowsers.Table;
			this._setSelectedDisplayType( b );
			this._setSvgDownloadVisibility( b );
			defaultBrowser = b.object;
		}

		defaultBrowser.resetVisitors();

		// wire up
		$.each( this._resultBrowsers, function ( key, b ) {
			defaultBrowser.addVisitor( b.object );
			b.object.setResult( resultData );
		} );

		return defaultBrowser;
	};

	/**
	 * @private
	 * @return {{defaultName: string?, optionsMap: Map.<string, Object>}}
	 */
	SELF.prototype._getBrowserOptions = function () {
		let defaultName = null;
		const optionsMap = new Map();
		const regex = /#(defaultView|view):(\w+)(\{.*\})?/g;
		let match;

		while ( ( match = regex.exec( this._query ) ) !== null ) {
			const name = match[2];
			if ( !Object.prototype.hasOwnProperty.call( this._resultBrowsers, name ) ) {
				continue;
			}
			if ( match[1] === 'defaultView' ) {
				defaultName = name;
			}
			if ( match[3] ) {
				const options = optionsMap.has( name ) ? optionsMap.get( name ) : {};
				try {
					optionsMap.set(
						name,
						$.extend( options, JSON.parse( match[3] ) )
					);
				} catch ( e ) {
					window.console.error( e );
				}
			}
		}

		return { defaultName, optionsMap };
	};

	/**
	 * @private
	 */
	SELF.prototype._initExamples = function () {
		const self = this;
		this._queryExampleDialog = new QueryExampleDialog(
			$( '#QueryExamples' ),
			this._querySamplesApi,
			function ( query, title ) {
				if ( !query || !query.trim() ) {
					return;
				}

				if ( self._editor ) {
					self._editor.setValue( '#' + title + '\n' + query );
					$( '#QueryExamples' ).one( 'hidden.bs.modal', function () {
						setTimeout( function () {
							self._editor.focus();
						}, 0 );
					} );
				} else {
					self.draw( query );
					window.location.hash = '#' + encodeURIComponent( '#' + title + '\n' + query );
				}
			},
			this._wikibaseApi
		);
	};

	/**
	 * @private
	 */
	SELF.prototype._initCodeExamples = function () {
		const self = this;
		if ( !self._codeSamplesApi ) {
			return;
		}
		new CodeExample(
			$( '#CodeExamples' ),
			function () {
				return self._codeSamplesApi.getExamples( self._query );
			}
		);
	};

	/**
	 * @private
	 */
	SELF.prototype._initQueryLinkPopover = function () {
		const self = this;
		const queryLinkPopoverOptions = {
			placement: 'left',
			'global_close': true,
			'html': true,
			'sanitize': false
		};
		$( '.shortUrlTrigger.result' ).clickover( $.extend( {
			'content': function () {
				let queryUrl;
				if ( self._editor ) {
					queryUrl = '#' + encodeURIComponent( self._editor.getValue() );
				} else {
					queryUrl = window.location.hash;
				}
				const $link = $( '<a>' ).attr( 'href', 'embed.html' + queryUrl );
				return self._shorten.shorten( $link[0].href );
			}
		}, queryLinkPopoverOptions ) ).click( function () {
			self._track( 'buttonClick_shortUrlResult' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'shortUrlResult' } );
		} );

		$( '#shortUrlTrigger-result-query' ).clickover( $.extend( {
			'content': function () {
				const queryUrl = '#' + encodeURIComponent( self._query );
				const $link = $( '<a>' ).attr( 'href', 'index.html' + queryUrl );
				return self._shorten.shorten( $link[0].href );
			}
		}, queryLinkPopoverOptions ) ).click( function () {
			self._track( 'buttonClick.shortUrlResultQuery' );
			self._trackStats( 'buttonClick_total', 1, 'c', { name: 'shortUrlResultQuery' } );
		} );
	};

	/**
	 * @private
	 */
	SELF.prototype._initHandlersDownloads = function () {
		const api = this._sparqlApi;
		const DOWNLOAD_FORMATS = {
			'CSV': {
				handler: $.proxy( api.getResultAsCsv, api ),
				mimetype: 'text/csv;charset=utf-8'
			},
			'JSON': {
				handler: $.proxy( api.getResultAsJson, api ),
				mimetype: 'application/json;charset=utf-8'
			},
			'TSV': {
				handler: $.proxy( api.getSparqlTsv, api ),
				mimetype: 'text/tab-separated-values;charset=utf-8'
			},
			'Simple TSV': {
				handler: $.proxy( api.getSimpleTsv, api ),
				mimetype: 'text/tab-separated-values;charset=utf-8',
				ext: 'tsv'
			},
			'Full JSON': {
				handler: $.proxy( api.getResultAsAllJson, api ),
				mimetype: 'application/json;charset=utf-8',
				ext: 'json'
			},
			'GeoJSON': {
				handler: $.proxy( api.getResultAsGeoJson, api ),
				mimetype: 'application/geo+json;charset=utf-8',
				ext: 'geojson'
			},
			'GPX': {
				handler: $.proxy( api.getResultAsGPX, api ),
				mimetype: 'application/gpx+xml;charset=utf-8',
				ext: 'gpx'
			},
			'KML': {
				handler: $.proxy( api.getResultAsKML, api ),
				mimetype: 'application/vnd.google-earth.kmz;charset=utf-8',
				ext: 'kml'
			},
			'HTML': {
				handler: $.proxy( api.getResultHTML, api ),
				mimetype: 'application/html;charset=utf-8',
				ext: 'html'
			},
			'SVG': {
				handler: function () {
					const $svg = $( '#query-result svg' );

					if ( !$svg.length ) {
						return null;
					}

					$svg.attr( {
						version: '1.1',
						'xmlns': 'http://www.w3.org/2000/svg',
						'xmlns:svg': 'http://www.w3.org/2000/svg',
						'xmlns:xlink': 'http://www.w3.org/1999/xlink'
					} );

					try {
						return '<?xml version="1.0" encoding="utf-8"?>\n'
							+ $svg[0].outerHTML;
					} catch ( ex ) {
						return null;
					}
				},
				mimetype: 'data:image/svg+xml;charset=utf-8',
				ext: 'svg'
			}
		};

		const self = this;
		const downloadHandler = function ( filename, handler, mimetype ) {
			return function ( e ) {
				e.preventDefault();

				self._track( 'buttonClick.download.' + filename );
				const data = handler();

				if ( data ) {
					self._trackStats( 'buttonClick_total', 1, 'c', { name: 'download', filename, status: 'success' } );
					download( data, filename, mimetype );
				} else {
					window.console.warn( 'Unable to create ' + filename + ' download' );
					self._track( 'buttonClick.downloadError.' + filename );
					self._trackStats( 'buttonClick_total', 1, 'c', { name: 'download', filename, status: 'error' } );
				}
			};
		};

		for ( const format in DOWNLOAD_FORMATS ) {
			const extension = DOWNLOAD_FORMATS[format].ext || format.toLowerCase();
			const formatName = format.replace( /\s/g, '-' );
			$( '#download' + formatName ).click( downloadHandler(
				'query.' + extension,
				DOWNLOAD_FORMATS[format].handler,
				DOWNLOAD_FORMATS[format].mimetype
			) );
		}
	};

	/**
	 * @private
	 */
	SELF.prototype._handleQueryResultBrowsers = function () {
		const self = this;

		$.each( this._resultBrowsers, function ( key, b ) {
			b.$element.off( 'click' );
			if ( b.object.isDrawable() ) {
				b.$element.removeClass( 'result-browser-inactive' );
				b.$element.css( 'opacity', 1 ).attr( 'href', '#' );
				b.$element.click( function () {
					$( this ).closest( '.open' ).removeClass( 'open' );

					self._setSelectedDisplayType( b );
					self._setSvgDownloadVisibility( b );

					$( '#query-result' ).html( '' );
					self._drawResult( b.object );
					self._selectedResultBrowser = key;
					self._track( 'buttonClick.display.' + key );
					self._trackStats( 'buttonClick_total', 1, 'c', { name: 'display', key } );
					return false;
				} );
			} else {
				b.$element.addClass( 'result-browser-inactive' );
				b.$element.css( 'opacity', 0.5 ).removeAttr( 'href' );
			}
		} );
	};

	/**
	 * @private
	 */
	SELF.prototype._drawErrorResult = function ( resultBrowser, reason ) {
		const data = _.find( this._resultBrowsers, function ( browser ) {
			if ( browser.object === resultBrowser ) {
				return browser;
			}
		} );

		this._resultBrowsers.Table.object.draw( $( '#query-result' ) );
		let extraText = data && data.label || null;
		if ( reason ) {
			// Sophox: say why, e.g. the Map Editor's "Query has no id column"
			extraText = extraText ? extraText + ' - ' + reason : reason;
		}
		this._actionBar.show( 'wdqs-action-error-display', extraText, 'warning' );
	};

	/**
	 * @private
	 */
	SELF.prototype._drawResult = function ( resultBrowser ) {
		const self = this;

		$( window ).off( 'scroll.resultBrowser' );
		$( window ).off( 'resize.resultBrowser' );
		this._actionBar.show( 'wdqs-action-render', '', 'success', 100 );
		function afterDraw() {
			$( '#MJX-CHTML-styles' ).replaceWith( MathJax.chtmlStylesheet() );
			self._actionBar.hide();

			const title = self._query.match( /#title:(.*)/ );

			if ( title && title[ 1 ] ) {
				self._actionBar.show( title[ 1 ], '' );
			}
		}

		function onDrawError( e ) {
			self._drawErrorResult( resultBrowser, e && e.message );

			window.console.error( e );
		}

		window.setTimeout( function () {
			try {
				$( '#query-result' ).show();
				MathJax.startup.output.clearCache();
				const drawn = resultBrowser.draw( $( '#query-result' ) );
				if ( drawn && typeof drawn.then === 'function' ) {
					// Asynchronous result browsers (e.g. the Map Editor) report errors via the promise
					drawn.then( afterDraw ).catch( onDrawError );
				} else {
					afterDraw();
				}
			} catch ( e ) {
				onDrawError( e );
			}

			self._handleQueryResultBrowsers();
		}, 20 );
	};

	/**
	 * @private
	 */
	SELF.prototype._setSelectedDisplayType = function ( browser ) {
		$( '#display-button-icon' ).attr( 'class', browser.icon.split( '-', 1 )[0] + ' ' + browser.icon );
		$( '#display-button-label' ).text( browser.label );
	};

	/**
	 * @private
	 */
	SELF.prototype._setSvgDownloadVisibility = function ( browser ) {
		let elements = $( '#downloadSVG' ).parent( 'li' );
		elements = elements.add( elements.prev( 'li.divider' ) );
		elements.toggle( !!browser.supportsSvgDownload );
	};

	/**
	 * @private
	 */
	SELF.prototype._track = function ( metricName, value, valueType ) {
		const referrerType = this._getReferrerType();
		this._trackingApi.track( this.trackingNamespace + 'app.' + metricName, value, valueType );
		this._trackingApi.track(
			this.trackingNamespace + 'referrer.' + referrerType + '.app.' + metricName,
			value,
			valueType
		);
	};

	/**
	 * @private
	 */
	SELF.prototype._trackStats = function ( metricName, value, valueType, labels ) {
		if ( !labels ) {
			labels = {};
		}
		labels.referrer = this._getReferrerType();

		this._trackingApi.trackStats(
			this.statsTrackingNamespace + 'app_' + metricName,
			value || 1,
			valueType || 'c',
			labels
		);
	};

	SELF.prototype._getReferrerType = function () {
		if ( !document.referrer ) {
			return 'no-referrer';
		}

		if ( document.referrer.startsWith( this._queryBuilderUrl ) ) {
			return 'query-builder';
		}

		return 'other-referrer';
	};

	/** @param {string} language */
	SELF.prototype.setLanguage = function ( language ) {
		this._queryExampleDialog.setLanguage( language );
	};

	/**
	 * Keys of `_resultBrowsers` to leave out; set before the first instance is created.
	 *
	 * @property {string[]}
	 */
	SELF.disabledResultBrowsers = [];

	return SELF;

}( jQuery, download, window ) );
