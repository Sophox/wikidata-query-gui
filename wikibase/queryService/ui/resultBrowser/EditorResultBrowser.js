var wikibase = wikibase || {};
wikibase.queryService = wikibase.queryService || {};
wikibase.queryService.ui = wikibase.queryService.ui || {};
wikibase.queryService.ui.resultBrowser = wikibase.queryService.ui.resultBrowser || {};

wikibase.queryService.ui.resultBrowser.EditorResultBrowser = ( function ( $, L, window, CONFIG, EditorMarker, EditorData ) {
	'use strict';

	const TILE_LAYER = {
		'OpenStreetMap (Standard)': {
			url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
			options: {
				attribution: '&copy; <a href="https://osm.org/copyright">OpenStreetMap</a> contributors'
			}
		},
		'Wikimedia': {
			url: 'https://maps.wikimedia.org/osm-intl/{z}/{x}/{y}{r}.png',
			options: {
				attribution: '<a href="https://maps.wikimedia.org/">Wikimedia</a> | &copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors'
			}
		}
	};

	/**
	 * A result browser for long lat coordinates
	 *
	 * @class wikibase.queryService.ui.resultBrowser.EditorResultBrowser
	 * @licence GNU GPL v2+
	 *
	 * @author Jonas Kress
	 * @author Katie Filbert
	 * @author Yuri Astrakhan
	 * @constructor
	 *
	 */
	function SELF() {
	}

	SELF.prototype = new wikibase.queryService.ui.resultBrowser.AbstractResultBrowser();

	/**
	 * @property {L.Map}
	 * @private
	 */
	SELF.prototype._map = null;

	/**
	 * @property {Object}
	 * @private
	 */
	SELF.prototype._markerLayer = null;

	/**
	 * Draw a map to the given element
	 *
	 * @param {jQuery} $element target element
	 */
	SELF.prototype.draw = async function ( $element ) {
		const result = this._result;
		if ( result.results.bindings.length === 0 ) {
			throw new Error( 'Nothing found!' );
		}

		// Upstream loads the configuration asynchronously (default-config.json + custom-config.json)
		const config = await CONFIG.getConfig();
		const $toolbar = $( '<div>' );
		let queryOpts = this.getOptions();
		if ( queryOpts._options ) {
			// Weird bug? in the parent class
			queryOpts = queryOpts._options;
		}
		this._ed = new EditorData( {
			queryOpts: queryOpts,
			config: config,
			columns: result.head.vars,
			$toolbar: $toolbar
		} );

		// Get the user first: it logs out an expired token, which the changeset lookup relies on
		const userInfo = await this._ed.getUserInfoAsync( false );
		const [ rawTemplates ] = await Promise.all( [
			$.get( 'templates.mustache' ),
			this._ed.findOpenChangeset() // the result is cached
		] );

		const templates = {};
		$( rawTemplates ).each( function ( id, item ) {
			if ( item.id ) {
				templates[item.id] = $( item ).html();
			}
		} );
		this._ed.init( templates );

		let center = [ 0, 0 ];
		if ( userInfo && userInfo.home ) {
			center = [ userInfo.home.lon, userInfo.home.lat ];
		}

		this._markerLayer = new EditorMarker( {
			'type': 'FeatureCollection',
			'features': result.results.bindings.map( EditorData.parseFeature )
		}, {
			zoom: this._getSafeZoom(),
			editorData: this._ed,
			resultBrowser: this
		} );

		const tileLayers = {};
		$.each( TILE_LAYER, function ( name, layer ) { return tileLayers[name] = L.tileLayer( layer.url, layer.options ); } );

		const $container = $( '<div>' ).attr( 'id', 'map' ).height( '100vh' );
		$container.append( $toolbar );
		this._ed.resetToolbar();

		$element.html( $container );

		this._map = L.map( 'map', {
			center: center,
			maxZoom: 18,
			minZoom: 2,
			fullscreenControl: true,
			preferCanvas: true,
			layers: [ tileLayers['OpenStreetMap (Standard)'], this._markerLayer ]
		} ).on( 'zoomend',
			function () { return this._markerLayer.onZoomChange( this._getSafeZoom() ); }.bind( this )
		).on( 'baselayerchange',
			function ( e ) { return this._ed.baseLayer = e.name; }.bind( this )
		).addControl(
			L.control.zoomBox( {
				modal: false,
				className: 'glyphicon glyphicon-zoom-in'
			} )
		).addControl(
			L.control.layers( tileLayers, null )
		);

		// if (userInfo && userInfo.home && userInfo.home.zoom) {
		// 	this._map.setZoom(Math.min(9, userInfo.home.zoom));
		// } else {
		this._map.fitBounds( this._markerLayer.getBounds() );
		// }

		// force zoom refresh
		this._markerLayer.onZoomChange( this._getSafeZoom() );
	};

	/**
	 * @private
	 */
	SELF.prototype._getSafeZoom = function () {
		return !this._map ? 6 : this._map.getZoom();
	};

	return SELF;
}( jQuery, L, window, CONFIG,
	wikibase.queryService.ui.resultBrowser.helper.EditorMarker,
	wikibase.queryService.ui.resultBrowser.helper.EditorData ) );
