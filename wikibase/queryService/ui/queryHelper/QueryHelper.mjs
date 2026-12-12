import { SparqlQuery } from './SparqlQuery.mjs';
import { RdfNamespaces } from '../../RdfNamespaces.mjs';
import { QueryTemplate } from './QueryTemplate.mjs';
import { i18n } from '../i18n/i18n.mjs';
import { VariableNames } from '../../VariableNames.mjs';

export const QueryHelper = ( function ( $, _ ) {
	'use strict';

	const FILTER_PREDICATES = {
		'http://www.w3.org/2000/01/rdf-schema#label': true,
		'http://schema.org/description': true,
		'http://www.bigdata.com/queryHints#optimizer': true,
		'http://www.w3.org/1999/02/22-rdf-syntax-ns#type': true
	};
	const TABLE_OPTIONS = {
		formatNoMatches: function () {
		}
	};

	/**
	 * A visual SPARQL editor for the Wikibase query service
	 *
	 * @class wikibase.queryService.ui.queryHelper.QueryHelper
	 * @license GNU GPL v2+
	 *
	 * @author Jonas Kress
	 * @constructor
	 * @param {wikibase.queryService.api.Wikibase} api
	 * @param {wikibase.queryService.ui.queryHelper.SelectorBox} selectorBox
	 * @param {boolean} [isBlazegraphCompatible=true]
	 */
	function SELF( api, selectorBox, isBlazegraphCompatible = true ) {
		this._api = api;
		this._selectorBox = selectorBox;
		this._isBlazegraphCompatible = isBlazegraphCompatible;
		this._query = new SparqlQuery();
	}

	/**
	 * @property {wikibase.queryService.api.Wikibase}
	 * @private
	 */
	SELF.prototype._api = null;

	/**
	 * @property {wikibase.queryService.ui.queryHelper.SelectorBox}
	 * @private
	 */
	SELF.prototype._selectorBox = null;

	/**
	 * @property {Function}
	 * @private
	 */
	SELF.prototype._changeListener = null;

	/**
	 * @property {wikibase.queryService.ui.queryHelper.SparqlQuery}
	 * @private
	 */
	SELF.prototype._query = null;

	/**
	 * @property {Object[]}
	 * @private
	 */
	SELF.prototype._triples = [];

	/**
	 * @property {boolean}
	 * @private
	 */
	SELF.prototype._isSimpleMode = false;

	/**
	 * @property {boolean}
	 * @private
	 */
	SELF.prototype._isBlazegraphCompatible = true;

	/**
	 * Set the SPARQL query string
	 *
	 * @param {string} query SPARQL query string
	 */
	SELF.prototype.setQuery = function ( query ) {
		const prefixes = RdfNamespaces.ALL_PREFIXES;
		this._query.parse( query, prefixes );

		this._selectorBox.setQuery( this._query );
	};

	/**
	 * Get the SPARQL query string
	 *
	 * @return {string|null}
	 */
	SELF.prototype.getQuery = function () {
		try {
			let q = this._query.getQueryString();
			if ( this._isBlazegraphCompatible ) {
				q = this._cleanQueryPrefixes( q );
			}
			return q.trim();
		} catch ( e ) {
			return null;
		}
	};

	/**
	 * Workaround for https://phabricator.wikimedia.org/T133316
	 *
	 * @private
	 */
	SELF.prototype._cleanQueryPrefixes = function ( query ) {
		const prefixRegex = new RegExp( 'PREFIX (' + VariableNames.PrefixPattern + '): <(.*)>', 'gi' );
		let m;
		const prefixes = {};
		let cleanQuery = query.replace( prefixRegex, '' ).replace( /\n+/g, '\n' );

		while ( ( m = prefixRegex.exec( query ) ) ) {
			const prefix = m[1];
			const uri = m[2].replace( /[\-\[\]\/\{\}\(\)\*\+\?\.\\\^\$\|]/g, '\\$&' );

			const newQuery = cleanQuery.replace( new RegExp( '<' + uri + '([^/>#]+?)>', 'gi' ),
				prefix + ':$1' );

			if ( cleanQuery !== newQuery ) {
				cleanQuery = newQuery;
				if ( !RdfNamespaces.STANDARD_PREFIXES[prefix] ) {
					prefixes[m[0]] = true;
				}
			}
		}

		cleanQuery = Object.keys( prefixes ).join( '\n' ) + '\n\n' + cleanQuery.trim();
		return cleanQuery;
	};

	/**
	 * Draw visual editor to given element
	 *
	 * @param {jQuery} $element
	 */
	SELF.prototype.draw = function ( $element ) {
		const template = QueryTemplate.parse( this._query );
		const self = this;
		const bindings = this._query.getBindings();

		if ( template !== null ) {
			try {
				return $element.html( template.getHtml(
					function ( variable ) {
						return self._getLabel( bindings[ variable ].expression );
					},
					this._selectorBox,
					function ( variable, oldId, newId ) {
						bindings[ variable ].expression = bindings[ variable ].expression
							.replace( new RegExp( oldId + '$' ), '' )
							+ newId;
						if ( self._changeListener ) {
							self._changeListener( self );
						}
					}
				) );
			} catch ( e ) {
				window.console.error( e );
			}
		}

		this._triples = this._query.getTriples();

		const subqueries = this._query.getSubQueries();
		while ( subqueries.length > 0 ) {
			const q = subqueries.pop();
			this._triples = this._triples.concat( q.getTriples() );
			subqueries.concat( q.getSubQueries() );
		}

		this._isSimpleMode = this._isSimpleQuery();
		$element.html( this._getHtml() );
	};

	/**
	 * Set the change listener
	 *
	 * @param {Function} listener a function called when query changed
	 */
	SELF.prototype.setChangeListener = function ( listener ) {
		this._changeListener = listener;
	};

	/**
	 * @private
	 */
	SELF.prototype._i18nSpan = function ( key, message ) {
		return $( '<span>' )
			.attr( 'data-i18n', key )
			.text( i18n.getMessage( key, message ) );
	};

	/**
	 * @private
	 */
	SELF.prototype._getHtml = function () {
		const self = this;
		const $html = $( '<div>' )
			.attr( 'class', 'panel-body-sub' );
		const $findTable = $( '<table>' )
			.attr( 'class', 'query-helper-data' )
			.bootstrapTable( TABLE_OPTIONS );
		const $showTable = $( '<table>' )
			.attr( 'class', 'query-helper-data' )
			.bootstrapTable( TABLE_OPTIONS );

		$.each( this._triples, function ( k, triple ) {
			if ( self._isNotRelevant( triple.triple ) ) {
				return;
			}

			if ( self._isInShowSection( triple.triple ) ) {
				$showTable.append( self._getTripleHtml( triple ) );
				return;
			}

			$findTable.append( self._getTripleHtml( triple ) );
		} );

		return $html.append(
			this._createSection( $findTable, this._createFindButton( $findTable ) ),
			this._createSection( $showTable, this._createShowButton( $showTable ) ),
			this._getLimitSection()
		);
	};

	/**
	 * @private
	 */
	SELF.prototype._getLimitSection = function () {
		const $limitSection = $( '<div>' )
			.attr( 'class', 'query-helper-limit-section' );
		const $limit = $( '<a data-type="number">' )
			.attr( 'href', '#' )
			.attr( 'id', 'query-helper-limit' )
			.data( 'value', this._query.getLimit() )
			.append( this._i18nSpan( 'wdqs-ve-limit', 'Limit' ) );
		const $value = $( '<span>' )
			.text( this._query.getLimit() || '' );

		const self = this;
		this._selectorBox.add( $limit, null, function ( value ) {
			if ( value === '0' ) {
				value = null;
			}

			$value.text( value || '' );
			self._query.setLimit( value );

			if ( self._changeListener ) {
				self._changeListener( self );
			}
		}, {
			trash: function () {
				self._query.setLimit( null );
				$limit.data( 'value', '' );
				$value.text( '' );
				if ( self._changeListener ) {
					self._changeListener( self );
				}
				return true;// close popover
			}
		} );

		return $limitSection.append( $limit.append( ' ', $value ) );
	};

	/**
	 * @private
	 */
	SELF.prototype._createSection = function ( $td2, $td1 ) {
		return $( '<table>' ).attr( 'class', 'query-helper-section' )
			.append( $( '<tr>' ).append(
				$( '<td>' ).append( $td1 ),
				$( '<td>' ).append( $td2 )
			) );
	};

	/**
	 * @private
	 */
	SELF.prototype._createFindButton = function ( $table ) {
		// Show link
		const $button = $( '<a class="btn">' )
			.append( this._i18nSpan( 'wdqs-ve-filter', 'Filter' ) )
			.attr( 'href', '#' ).prepend(
				'<span class="glyphicon glyphicon-plus" aria-hidden="true"></span>', ' ' )
			.tooltip( {
				title: 'Click to add new item'
			} ).attr( 'id', 'query-helper-filter' )
			.attr( 'data-type', 'item' ).attr( 'data-auto_open', true );

		// SelectorBox
		const self = this;
		this._selectorBox.add( $button, null, function ( id, name, propertyId ) {
			const entity = 'http://www.wikidata.org/entity/' + id;// FIXME technical debt

			const variable = self._query.getBoundVariables().shift() ||
				VariableNames.makeVariableName( name );

			const prop = 'http://www.wikidata.org/prop/direct/' + ( propertyId || 'P31' );// FIXME technical debt
			const triple = self._query.addTriple( variable, prop, entity, false );
			if ( !self._query.hasVariable( variable ) ) {
				self._query.addVariable( variable );
			}

			self._addLabelVariableAfterItemColumn( prop.split( '/' ).pop(), triple );

			$table.append( self._getTripleHtml( triple ) );

			if ( self._changeListener ) {
				self._changeListener( self );
			}
		} );

		return $button;
	};

	/**
	 * @private
	 */
	SELF.prototype._createShowButton = function ( $table ) {
		// Show link
		const $button = $( '<a class="btn">' )
			.append( this._i18nSpan( 'wdqs-ve-show', 'Show' ) )
			.attr( 'href', '#' ).prepend(
				'<span class="glyphicon glyphicon-plus" aria-hidden="true"></span>', ' ' )
			.tooltip( {
				title: 'Click to add new property'
			} ).attr( 'id', 'query-helper-show' )
			.attr( 'data-type', 'property' ).attr( 'data-auto_open', true );

		// SelectorBox
		const self = this;
		this._selectorBox.add( $button, null, function ( id, name ) {
			const prop = 'http://www.wikidata.org/prop/direct/' + id;// FIXME technical debt

			const subject = self._query.getBoundVariables().shift() || '?item';
			const variable2 = VariableNames.makeVariableName( name );

			const triple = self._query.addTriple( subject, prop, variable2, true );
			self._query.addVariable( variable2 );

			self._addLabelVariableAfterItemColumn( prop.split( '/' ).pop(), triple );

			$table.append( self._getTripleHtml( triple ) );

			if ( self._changeListener ) {
				self._changeListener( self );
			}
		} );

		return $button;
	};

	/**
	 * @private
	 */
	SELF.prototype._addLabelVariableAfterItemColumn = function ( propertyId, triple ) {
		const self = this;

		this._api.getDataType( propertyId ).done( function ( type ) {
			if ( type === 'wikibase-item' ) {
				self._addLabelVariable( triple );
			}
		} );
	};

	/**
	 * @private
	 */
	SELF.prototype._isNotRelevant = function ( triple ) {
		if ( FILTER_PREDICATES[triple.predicate] ) {
			return true;
		}

		if ( this._isSimpleMode && this._isInShowSection( triple ) &&
				( this._query.hasVariable( triple.object ) === false &&
						this._query.hasVariable( triple.object + 'Label' ) === false &&
						this._query.isWildcardQuery() === false ) ) {
			return true;
		}

		return false;
	};

	/**
	 * @private
	 */
	SELF.prototype._isInShowSection = function ( triple ) {
		const bindings = this._query.getBindings();

		// Must match ?value wdt:Pxx ?item
		if ( this._isVariable( triple.subject ) && this._isVariable( triple.object ) &&
				!bindings[triple.subject] && !bindings[triple.object] ) {
			return true;
		}

		return false;
	};

	/**
	 * @private
	 */
	SELF.prototype._getTripleHtml = function ( triple ) {
		const self = this;
		const $triple = $( '<tr>' );
		const bindings = this._query.getBindings();

		$.each( triple.triple, function ( k, entity ) {
			if ( self._isVariable( entity ) && bindings[entity] &&
					typeof bindings[entity].expression === 'string' ) {
				entity = bindings[entity].expression;
			}

			if ( self._isVariable( entity ) ) {
				if ( self._isSimpleMode ) {
					return;
				}
				entity = entity.replace( '?', '' ).replace( /_/g, '_<wbr>' );
				$triple.append( $( '<td>' ).append( entity ) );
				return;
			}

			if ( entity.type && entity.type === 'path' ) {
				$triple.append( $( '<td>' ).append( self._getTripleEntityPathHtml( entity, triple, k ) ), ' ' );
			} else {
				$triple.append( $( '<td>' ).append( self._getTripleEntityHtml( entity, triple, k ) ), ' ' );
			}
		} );

		return $triple.append( this._getTripleHtmlToolbar( $triple, triple ) );
	};

	/**
	 * @private
	 */
	SELF.prototype._getTripleHtmlToolbar = function ( $triple, triple ) {
		const self = this;

		const $delete = $( '<a href="#">' ).addClass( 'glyphicon glyphicon-trash' ).click( function () {
			const variables = _.compact( triple.triple ).filter( function ( v ) {
				return typeof v === 'string' && v.startsWith( '?' );
			} );
			const variablesLabels = variables.map( function ( v ) {
				return v + 'Label';
			} );

			triple.remove();
			$triple.remove();
			self._query.cleanupVariables( variables.concat( variablesLabels ) );

			if ( self._changeListener ) {
				self._changeListener( self );
			}
			return false;
		} ).tooltip( {
			title: i18n.getMessage( 'wdqs-ve-remove-row-title' )
		} );

		const $label = $( '<a href="#">' ).addClass( 'glyphicon glyphicon-tag' ).click( function () {
			self._addLabelVariable( triple );
			if ( self._changeListener ) {
				self._changeListener( self );
			}
			return false;
		} ).tooltip( {
			title: i18n.getMessage( 'wdqs-ve-add-label-title' )
		} );

		return $( '<td class="toolbar">' ).append( $label, $delete );
	};

	/**
	 * @private
	 */
	SELF.prototype._addLabelVariable = function ( triple ) {

		this._query.convertWildcardQueryToUseVariables();

		if ( triple.triple.object.startsWith( '?' ) ) {
			this._query.addVariable( triple.triple.object + 'Label' );
		} else {
			this._query.addVariable( triple.triple.subject + 'Label' );
		}
		if ( this._changeListener ) {
			this._changeListener( this );
		}
	};

	/**
	 * @private
	 * @param {string} [entity]
	 * @return {boolean}
	 */
	SELF.prototype._isVariable = function ( entity ) {
		return typeof entity === 'string' && entity.startsWith( '?' );
	};

	/**
	 * @private
	 * @return {boolean}
	 */
	SELF.prototype._isSimpleQuery = function () {
		const boundVariables = {};

		const self = this;
		$.each( this._triples, function ( k, t ) {
			// Must match ?value wdt:Pxx ?item
			if ( self._isVariable( t.triple.subject ) &&
					self._isVariable( t.triple.object ) === false ) {
				boundVariables[t.triple.subject] = true;
			}
		} );

		return Object.keys( boundVariables ).length <= 1;
	};

	/**
	 * @private
	 */
	SELF.prototype._getTripleEntityPathHtml = function ( path, triple ) {
		const self = this;
		const $path = $( '<span>' );
		$.each( path.items, function ( k, v ) {
			if ( v.type && v.type === 'path' ) {
				$path.append( self._getTripleEntityPathHtml( v, triple ) );
				return;
			}

			if ( k > 0 && path.pathType === '/' ) {
				const or = i18n.getMessage( 'wdqs-ve-or', 'or' );
				const subtype = i18n.getMessage( 'wdqs-ve-subtype', 'subtype' );
				$path.append( ' ' + or + ' ' + subtype + ' ' );
			}
			if ( path.pathType === '*' ) {
				const any = i18n.getMessage( 'wdqs-ve-any', 'any' );
				$path.append( ' ' + any + ' ' );
			}

			// FIXME: Do not fake triple here
			let newTriple = path.items.reduce( function ( o, v, i ) {
				o[i] = v;
				return o;
			}, {} );
			newTriple = $.extend( newTriple, triple.triple );
			triple = $.extend( {}, triple );
			triple.triple = newTriple;

			$path.append( self._getTripleEntityHtml( v, triple, k ) );
		} );

		return $path;
	};

	/**
	 * @private
	 */
	SELF.prototype._getTripleEntityHtml = function ( entity, triple, key ) {
		const self = this;
		const $label = $( '<span>' );

		this._getLabel( entity ).done( function ( label, id, description, type ) {
			const $link = $( '<a>' )
				.text( label || id )
				.attr( { 'data-id': id, 'data-type': type, href: '#' } )
				.appendTo( $label );

			$label.tooltip( {
				'title': '(' + id + ') ' + description
			} );
			$( $label ).on( 'show.bs.tooltip', function () {
				if ( $( '.tooltip' ).is( ':visible' ) ) {
					$( '.tooltip' ).not( this ).hide();
				}
			} );

			// TODO: refactor method
			self._selectorBox.add( $link, triple.triple, function ( selectedId ) {
				const newEntity = entity.replace( new RegExp( id + '$' ), '' ) + selectedId;// TODO: technical debt

				$label.replaceWith( self._getTripleEntityHtml( newEntity, triple, key ) );

				if ( !self._isVariable( triple.triple[key] ) ) {
					triple.triple[key] = newEntity;
				} else {
					self._query.getBindings()[triple.triple[key]].expression = newEntity;
				}

				if ( self._changeListener ) {
					self._changeListener( self );
				}

			} );

		} ).fail( function () {
			$label.text( entity );
		} );

		return $label;
	};

	/**
	 * @private
	 */
	SELF.prototype._getLabel = function ( url ) {
		const deferred = $.Deferred();

		const entity = url.match( /(Q|P)([0-9]+)/ );// TODO: make use of Rdf namespaces
		if ( !entity ) {
			return deferred.reject().promise();
		}

		const type = {
			P: 'property',
			Q: 'item'
		}[entity[1]];
		const term = entity[0];

		this._api.searchEntities( term, type ).done( function ( data ) {
			$.each( data.search, function ( key, value ) {
				deferred.resolve( value.label, value.id, value.description, type );
				return false;
			} );
		} );

		return deferred.promise();
	};

	return SELF;
}( jQuery, _ ) );
