import { AbstractDimpleChartResultBrowser } from './AbstractDimpleChartResultBrowser.mjs';

export const AreaChartResultBrowser = ( function ( dimple ) {
	'use strict';

	const PARENT = AbstractDimpleChartResultBrowser;

	/**
	 * A area chart result browser
	 *
	 * @class wikibase.queryService.ui.resultBrowser.AreaChartResultBrowser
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
		return dimple.plot.area;
	};

	return SELF;
}( dimple ) );
