import { api } from '../../../api/api.mjs';
import { RdfNamespaces } from '../../../RdfNamespaces.mjs';

export const TooltipRdf = ( function ( CodeMirror, $, _ ) {
	'use strict';

	/**
	 * Wikibase RDF tooltip for codemirror editor
	 *
	 * @license GNU GPL v2+
	 * @class wikibase.queryService.ui.editor.tooltip.Rdf
	 *
	 * @author Jonas Kress
	 * @constructor
	 * @param {TooltipRepository} tooltipRepository
	 * @param {RdfNamespaces} rdfNamespaces
	 */
	function SELF( tooltipRepository, rdfNamespaces ) {
		this._tooltipRepository = tooltipRepository;
		this._rdfNamespaces = rdfNamespaces;

		if ( !this._api ) {
			this._api = new api.Wikibase();
		}

		if ( !this._rdfNamespaces ) {
			this._rdfNamespaces = RdfNamespaces;
		}
	}

	/**
	 * @property {RdfNamespaces}
	 * @private
	 */
	SELF.prototype._rdfNamespaces = null;

	/**
	 * @property {CodeMirror}
	 * @private
	 */
	SELF.prototype._editor = null;

	/**
	 * Set the editor the onmouseover callback is registered to
	 *
	 * @param {CodeMirror} editor
	 */
	SELF.prototype.setEditor = function ( editor ) {
		this._editor = editor;
		this._registerHandler();
	};

	SELF.prototype._registerHandler = function () {
		const self = this;

		CodeMirror.on( this._editor.getWrapperElement(), 'mouseover', _.debounce( function ( e ) {
			self._triggerTooltip( e );
		}, 300 ) );
	};// TODO: Remove CodeMirror dependency

	SELF.prototype._triggerTooltip = function ( e ) {
		this._removeToolTip();
		this._createTooltip( e );
	};

	SELF.prototype._createTooltip = function ( e ) {
		const posX = e.clientX;
		const posY = e.clientY + $( window ).scrollTop();
		const token = this._editor.getTokenAt( this._editor.coordsChar( {
			left: posX,
			top: posY
		} ) ).string;

		if ( !token.match( /.+\:(Q|P|L)[0-9]+$/ ) ) {
			return;
		}

		const prefixes = this._extractPrefixes( this._editor.doc.getValue() );
		const prefix = token.split( ':', 1 )[0];
		const entityId = token.split( ':' ).pop();

		if ( !prefixes[prefix] ) {
			return;
		}

		const self = this;
		this._tooltipRepository.getTooltipContentForId( entityId ).then( function ( content ) {
			self._showToolTip( content, {
				x: posX,
				y: posY
			} );
		} );
	};

	SELF.prototype._removeToolTip = function () {
		$( '.wikibaseRDFtoolTip' ).remove();
	};

	SELF.prototype._showToolTip = function ( $content, pos ) {
		if ( !$content || !pos ) {
			return;
		}

		$( '<div class="panel panel-info">' ).css( 'position', 'absolute' ).css( 'z-index', '100' )
			.css( 'max-width', '200px' ).css( {
				top: pos.y + 2,
				left: pos.x + 2
			} ).addClass( 'wikibaseRDFtoolTip' ).append(
				$( '<div class="panel-body">' ).append( $content ).css( 'padding', '10px' ) )
			.appendTo( 'body' ).fadeIn( 'slow' );
	};

	/**
	 * @private
	 * @param {string} text
	 * @return {Object.<string,string>}
	 */
	SELF.prototype._extractPrefixes = function ( text ) {
		const prefixes = this._rdfNamespaces.getPrefixMap( this._rdfNamespaces.ENTITY_TYPES );
		const lines = text.split( '\n' );

		const self = this;
		$.each( lines, function ( index, line ) {
			// PREFIX wd: <http://www.wikidata.org/entity/>
			const matches = line.match( /(PREFIX) (\S+): <([^>]+)>/ );
			if ( matches ) {
				if ( self._rdfNamespaces.ENTITY_TYPES[matches[3]] ) {
					prefixes[matches[2]] = self._rdfNamespaces.ENTITY_TYPES[matches[3]];
				}
			}
		} );

		return prefixes;
	};

	return SELF;

}( CodeMirror, jQuery, _ ) );
