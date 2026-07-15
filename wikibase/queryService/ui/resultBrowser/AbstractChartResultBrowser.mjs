import { AbstractResultBrowser } from './AbstractResultBrowser.mjs';

export const AbstractChartResultBrowser = ( function ( $, window ) {
	'use strict';

	/**
	 * An abstract result browser for charts
	 *
	 * @class wikibase.queryService.ui.resultBrowser.TreeResultBrowser
	 * @license GNU GPL v2+
	 *
	 * @author Jonas Kress
	 *
	 * @constructor
	 */
	function SELF() {
	}

	SELF.prototype = new AbstractResultBrowser();

	/**
	 * Returns all columns that contain labels
	 *
	 * @protected
	 * @return {string[]}
	 */
	SELF.prototype._getLabelColumns = function () {
		const self = this;
		const row = self._getRows()[0];

		return self._getColumns().filter( function ( column ) {
			return self._getFormatter().isLabel( row[column] );
		} );
	};

	/**
	 * Returns all columns that contain numbers
	 *
	 * @protected
	 * @return {number[]}
	 */
	SELF.prototype._getNumberColumns = function () {
		const self = this;
		const rows = self._getRows();

		return self._getColumns().filter( function ( column ) {
			return rows.some( function ( row ) {
				return row[column] && self._getFormatter().isNumber( row[column] );
			} );
		} );
	};

	/**
	 * @protected
	 * @return {string[]}
	 */
	SELF.prototype._getColumns = function () {
		return this._result.head.vars;
	};

	/**
	 * @protected
	 * @return {Object[]}
	 */
	SELF.prototype._getRows = function () {
		return this._result.results.bindings;
	};

	return SELF;
}( jQuery, window ) );
