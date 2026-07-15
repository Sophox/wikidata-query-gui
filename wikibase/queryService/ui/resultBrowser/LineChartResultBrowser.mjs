import { AbstractDimpleChartResultBrowser } from './AbstractDimpleChartResultBrowser.mjs';

export const LineChartResultBrowser = ( function ( dimple ) {
	'use strict';

	const PARENT = AbstractDimpleChartResultBrowser;

	/**
	 * A line chart result browser
	 *
	 * @class wikibase.queryService.ui.resultBrowser.LineChartResultBrowser
	 * @license GNU GPL v2+
	 *
	 * @author Jonas Kress
	 *
	 * @constructor
	 */
	function SELF() {
		this._dataColumns = {};
	}

	SELF.prototype = new PARENT();

	SELF.prototype._getPlotType = function () {
		return dimple.plot.line;
	};

	return SELF;
}( dimple ) );
