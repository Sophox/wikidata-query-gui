import { AbstractResultBrowser } from './AbstractResultBrowser.mjs';

export const PolestarResultBrowser = ( function ( $, window, _ ) {
	'use strict';

	const POLESTAR = 'polestar/embed.html';
	const GRAPH_QUERY_PREFIX = 'wikidatasparql://query.wikidata.org/?query=';

	/**
	 * A polestar graph maker.
	 *
	 * @class wikibase.queryService.ui.resultBrowser.PolestarResultBrowser
	 * @licence GNU GPL v2+
	 *
	 * @constructor
	 *
	 */
	function SELF() {
	}

	SELF.prototype = new AbstractResultBrowser();

	/**
	 * Draw to the given element
	 *
	 * @param {jQuery} $element target element
	 */
	SELF.prototype.draw = function ( $element ) {
		const polestarData = {
			url: GRAPH_QUERY_PREFIX + location.hash.substr( 1 ),
			name: 'Imported from Wikidata Query Service',
			_directEmbed: true
		};
		const $container = $( '<iframe>' ).attr( {
			'src': POLESTAR + '#' + encodeURIComponent( JSON.stringify( polestarData ) ),
			'class': 'graph-iframe'
		} ).height( '98vh' );

		$element.append( $container );
		window.setTimeout( function () {
			$container.scrollIntoView();
		}, 50 );
	};

	/**
	 * Receiving data from the visit
	 *
	 * @param {Object} data
	 * @return {boolean} false if there is no revisit needed
	 */
	SELF.prototype.visit = function ( data ) {
		this._drawable = true;
		return false;
	};

	return SELF;
}( jQuery, window, _ ) );
