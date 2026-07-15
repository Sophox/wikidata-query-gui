import { AbstractDimpleChartResultBrowser } from './AbstractDimpleChartResultBrowser.mjs';

export const ScatterChartResultBrowser = ( function ( dimple ) {
	'use strict';

	const PARENT = AbstractDimpleChartResultBrowser;

	/**
	 * A scatter chart result browser
	 *
	 * @class wikibase.queryService.ui.resultBrowser.ScatterChartResultBrowser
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
		return dimple.plot.scatter;
	};

	return SELF;
}( dimple ) );
