import { AbstractChartResultBrowser } from './AbstractChartResultBrowser.mjs';

export const TreeResultBrowser = ( function ( $, _, window ) {
	'use strict';

	const SPARQL_ITEM_PROPERTIES = 'SELECT ?property ?propertyLabel ?value ?valueItemLabel ?valueImage WHERE {' +
		'{' +
		'  SELECT ?property ?value ?valueImage ?valueItem WHERE {' +
		'    BIND(<{ENTITY_URI}> AS ?item)' +
		'    ?item ?prop ?value .' +
		'    ?property <http://wikiba.se/ontology#directClaim> ?prop .' +
		'    ?property <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://wikiba.se/ontology#Property> .' +
		'    OPTIONAL { ?value <http://www.wikidata.org/prop/direct/P18> ?valueImage }' +
		'    OPTIONAL { BIND(?value AS ?valueItem) FILTER(STRSTARTS(STR(?value), STR(http://www.wikidata.org/entity/))) }' +
		'  }' +
		'}' +
		'OPTIONAL { ?property <http://www.w3.org/2000/01/rdf-schema#label> ?propertyLabel' +
		' FILTER( LANG(?propertyLabel) = "[AUTO_LANGUAGE]" ) }' +
		'OPTIONAL { ?property <http://www.w3.org/2000/01/rdf-schema#label> ?propertyLabel' +
		' FILTER( LANG(?propertyLabel) = "mul" ) }' +
		'OPTIONAL { ?property <http://www.w3.org/2000/01/rdf-schema#label> ?propertyLabel' +
		' FILTER( LANG(?propertyLabel) = "en" ) }' +
		'OPTIONAL { ?value <http://www.w3.org/2000/01/rdf-schema#label> ?valueItemLabel' +
		' FILTER( LANG(?valueItemLabel) = "[AUTO_LANGUAGE]" ) }' +
		'OPTIONAL { ?value <http://www.w3.org/2000/01/rdf-schema#label> ?valueItemLabel' +
		' FILTER( LANG(?valueItemLabel) = "mul" ) }' +
		'OPTIONAL { ?value <http://www.w3.org/2000/01/rdf-schema#label> ?valueItemLabel' +
		' FILTER( LANG(?valueItemLabel) = "en" ) }' +
		// Note: The code below already takes care of the final fallback to the entity id
		'}';

	/**
	 * A tree result browser
	 *
	 * @class wikibase.queryService.ui.resultBrowser.TreeResultBrowser
	 * @license GNU GPL v2+
	 *
	 * @author Jonas Kress
	 *
	 * @constructor
	 */
	function SELF() {
		this._labelColumns = {};
	}

	SELF.prototype = new AbstractChartResultBrowser();

	/**
	 * @property {boolean}
	 * @private
	 */
	SELF.prototype._isDrawable = false;

	/**
	 * @property {Object}
	 * @private
	 */
	SELF.prototype._jsTree = null;

	/**
	 * @property {Object}
	 * @private
	 */
	SELF.prototype._nodes = null;

	/**
	 * Draw browser to the given element
	 *
	 * @param {jQuery} $element to draw at
	 */
	SELF.prototype.draw = function ( $element ) {

		const self = this;
		this._nodes = this._extractNodes( $.proxy( this._iterateResult, this ) );

		const $container = $( '<div>' ).jstree( {
			core: {
				data: _.compact( self._nodes ),
				'check_callback': true
			},
			plugins: [
				'types', 'wholerow', 'contextmenu', 'unique'
			],
			types: {
				default: {
					icon: 'glyphicon glyphicon-barcode'
				}
			},
			contextmenu: {
				items: function ( $node ) {
					return {
						Open: {
							label: self._nodes[$node.id].url,
							icon: 'glyphicon glyphicon-link',
							action: function () {
								window.open( self._nodes[ $node.id ].url, '_blank' );
							}
						},
						explore: {
							label: self._nodes[$node.id].url,
							icon: 'glyphicon glyphicon-download-alt',
							action: function () {
								self._expandTree( self._nodes[ $node.id ] );
							}
						}

					};
				}
			}
		} );

		this._jsTree = $container.jstree();
		$element.empty().append( $container );
	};

	/**
	 * @private
	 */
	SELF.prototype._extractNodes = function ( iterator, parentNode ) {
		let prevRow = null;
		let currentNode = null;
		const nodes = {};
		const format = this._getFormatter();

		iterator( function ( field, key, row ) {
			if ( row !== prevRow ) {
				currentNode = null;
				prevRow = row;
			}

			if ( field && field.value ) {
				// This assumes the loop found e.g. ?property before ?propertyLabel
				if ( currentNode && ( format.isLabel( field ) || format.isNumber( field ) ) ) {
					nodes[currentNode].text = ( nodes[currentNode].text || '' ) + ' ' + field.value;
				}

				if ( currentNode && format.isCommonsResource( field.value ) ) {
					nodes[currentNode].icon = format.getCommonsResourceThumbnailUrl( field.value, 24 );
				}

				if ( format.isEntity( field ) ) {
					const parent = currentNode || parentNode || '#';
					const id = parent + field.value;
					nodes[id] = {
						id,
						parent,
						url: field.value,
						state: { opened: false }
					};
					currentNode = id;
				}
			}
		} );

		for ( const id in nodes ) {
			const node = nodes[ id ];
			if ( !node.text ) {
				// Fallback in case the loop above couldn't find the corresponding ?propertyLabel or
				// ?valueItemLabel fields
				node.text = node.url.split( '/' ).pop();
			}
		}

		return nodes;
	};

	SELF.prototype._expandTree = function ( node ) {
		const self = this;

		this.getSparqlApi().query( SPARQL_ITEM_PROPERTIES.replace( '{ENTITY_URI}', node.url ) ).done(
			function () {
				const data = self.getSparqlApi().getResultRawData();
				const iterator = function ( cb ) {
					$.each( data.results.bindings, function ( rowNum, row ) {
						$.each( data.head.vars, function ( rowNum1, key ) {
							const field = row[key] || null;
							cb( field, key, row, rowNum );
						} );
					} );
				};
				const nodes = self._extractNodes( iterator, node.id );

				$.extend( self._nodes, nodes );
				$.each( nodes, function ( key, node ) {
					// jscs:disable
					self._jsTree.create_node( node.parent, node );// jshint ignore:line
					// jscs:enable
				} );
			}
		);
	};

	/**
	 * Checks whether the browser can draw the given result
	 *
	 * @return {boolean}
	 */
	SELF.prototype.isDrawable = function () {
		return this._isDrawable;
	};

	/**
	 * Receiving data from the visit
	 *
	 * @param {Object} data
	 * @return {boolean} false if there is no revisit needed
	 */
	SELF.prototype.visit = function ( data ) {
		if ( this._getFormatter().isEntity( data ) ) {
			this._isDrawable = true;
			return false;
		}
		return true;
	};

	return SELF;
}( jQuery, _, window ) );
