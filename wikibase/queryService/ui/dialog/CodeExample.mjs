export const CodeExample = ( function ( $, CodeMirror ) {
	'use strict';

	const CODEMIRROR_DEFAULTS = { readOnly: true, autofocus: true, autoRefresh: true, lineNumbers: true, lineWrapping: true };

	/**
	 * A ui dialog for code examples with current query
	 *
	 * @class wikibase.queryService.ui.dialog.CodeExample
	 * @license GNU GPL v2+
	 *
	 * @author Jonas Kress
	 * @constructor
	 *
	 * @param {jQuery} $element
	 * @param {Function} getCodeExamples
	 */
	function SELF( $element, getCodeExamples ) {

		this._$element = $element;
		this._getCodeExamples = getCodeExamples;

		this._init();
	}

	/**
	 * @property {jQuery}
	 * @private
	 */
	SELF.prototype._$element = null;

	/**
	 * @property {Function}
	 * @private
	 */
	SELF.prototype._getCodeExamples = null;

	/**
	 * @private
	 */
	SELF.prototype._init = function () {
		const self = this;

		this._$element.on( 'show.bs.modal', function () {
			self._getCodeExamples().then( function ( d ) {
				self._update( d );
			} );
		} );
	};

	/**
	 * @private
	 * @param {Object.<string,Object>} examples
	 */
	SELF.prototype._update = function ( examples ) {
		const $tabs = this._$element.find( '.nav-tabs' ).empty();
		const $panes = this._$element.find( '.tab-content' ).empty();
		const $tab = $( '<li role="presentation"></li>' );
		const $pane = $( '<div role="tabpanel" class="tab-pane">' );
		const $button = $( '<a role="tab" data-toggle="tab">' );

		$.each( examples, function ( lang, data ) {
			const code = data.code;
			const mode = data.mimetype;
			const $text = $( '<textarea>' ).text( code );
			$tabs.append(
				$tab.clone()
					.addClass( $tabs.is( ':empty' ) ? 'active' : '' )
					.append(
						$button.clone()
							.attr( 'href', '#' + $.escapeSelector( lang ) )
							.text( lang )
					)
			);
			$panes.append(
				$pane.clone()
					.addClass( $panes.is( ':empty' ) ? 'active' : '' )
					.attr( 'id', lang )
					.append( $text )
			);
			CODEMIRROR_DEFAULTS.mode = mode;
			CodeMirror.fromTextArea( $text[0], CODEMIRROR_DEFAULTS );
		} );
	};

	return SELF;
}( jQuery, CodeMirror ) );
