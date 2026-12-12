import { Tracking } from './Tracking.mjs';
import { NoOpTracking } from './NoOpTracking.mjs';

/**
 * @return {wikibase.queryService.api.Tracking|wikibase.queryService.api.NoOpTracking}
 */
export const getTrackingServiceBasedOnGlobalContext = function () {
	'use strict';

	if (
		location.hostname !== 'query.wikidata.org' ||
		/^1|yes/.test( navigator.doNotTrack || window.doNotTrack )
	) {
		return new NoOpTracking();
	}

	return new Tracking();
};
