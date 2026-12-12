import { AbstractDimpleChartResultBrowser } from './AbstractDimpleChartResultBrowser.mjs';

export const BarChartResultBrowser = ( function ( dimple ) {
	'use strict';

	const PARENT = AbstractDimpleChartResultBrowser;

	/**
	 * A bar chart result browser
	 *
	 * @class wikibase.queryService.ui.resultBrowser.BarChartResultBrowser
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
		return dimple.plot.bar;
	};

	return SELF;
}( dimple ) );
