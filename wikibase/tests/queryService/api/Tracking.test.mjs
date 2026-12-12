import { Tracking } from '../../../queryService/api/Tracking.mjs';

( function ( $, QUnit, sinon ) {
	'use strict';

	QUnit.module( 'wikibase.queryService.api.Tracking', ( hooks ) => {
		hooks.afterEach( () => {
			sinon.restore();
		} );

		QUnit.test( 'prepends metric name with mediawiki prefix to comply with Stats service requirements', function ( assert ) {
			const beaconStub = sinon.stub( navigator, 'sendBeacon' );
			const trackingApi = new Tracking();

			try {
				trackingApi.trackStats( 'wikibase_queryService_ui_app_init_total', 1, 'c', {} );
			} finally {} // eslint-disable-line no-empty

			assert.ok( beaconStub.called );
			assert.ok( beaconStub.calledWith( 'https://www.wikidata.org/beacon/stats?mediawiki_wikibase_queryService_ui_app_init_total:1|c' ) );
		} );

		QUnit.test( 'given a metric name already has mediawiki prefix, does not add it double', function ( assert ) {
			const beaconStub = sinon.stub( navigator, 'sendBeacon' );
			const trackingApi = new Tracking();

			try {
				trackingApi.trackStats( 'mediawiki_wikibase_queryService_ui_app_init_total', 1, 'c', {} );
			} finally {} // eslint-disable-line no-empty

			assert.ok( beaconStub.called );
			assert.ok( beaconStub.calledWith( 'https://www.wikidata.org/beacon/stats?mediawiki_wikibase_queryService_ui_app_init_total:1|c' ) );
		} );
	} );
}( jQuery, QUnit, sinon ) );
