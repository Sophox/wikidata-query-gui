export const Tracking = ( function () {
	'use strict';

	const STATSD_API_ENDPOINT = 'https://www.wikidata.org/beacon/statsv';
	const STATS_API_ENDPOINT = 'https://www.wikidata.org/beacon/stats';
	const METRIC_PREFIX = 'mediawiki_';

	/**
	 * API for the Tracking API
	 *
	 * @class wikibase.queryService.api.Tracking
	 * @license GNU GPL v2+
	 *
	 * @author Addshore
	 * @constructor
	 */
	function SELF() {
		this._statsdEndpoint = STATSD_API_ENDPOINT;
		this._statsEndpoint = STATS_API_ENDPOINT;
	}

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._statsdEndpoint = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._statsEndpoint = null;

	/**
	 * @param {string} metricName
	 * @param {number} [value]
	 * @param {string} [valueType]
	 *
	 * @return {jQuery.Promise}
	 */
	SELF.prototype.track = function ( metricName, value, valueType ) {
		if ( !value ) {
			value = 1;
		}
		if ( !valueType ) {
			valueType = 'c';
		}

		// https://www.wikidata.org/beacon/statsv?test.statsv.foo2=5c
		return this._track( metricName + '=' + value + valueType );
	};

	/**
	 * @param {string} metricName
	 * @param {number} value
	 * @param {string} valueType
	 * @param {Object.<string,string>} [labels={}]
	 *
	 * @return {jQuery.Promise}
	 */
	SELF.prototype.trackStats = function ( metricName, value, valueType, labels ) {
		if ( !value ) {
			value = 1;
		}
		if ( !valueType ) {
			valueType = 'c';
		}
		if ( !labels ) {
			labels = {};
		}

		const statsdExample = this._formatDogstatsd( this._getMetricName( metricName ), value + '|' + valueType, labels );

		return this._sendBeacon( this._statsEndpoint + '?' + statsdExample );
	};

	/**
	 * @private
	 * @param {string} query
	 * @return {jQuery.Promise}
	 */
	SELF.prototype._track = function ( query ) {
		return this._sendBeacon( this._statsdEndpoint + '?' + query );
	};

	/**
	 * @private
	 * @param {string} metricName
	 * @return {string}
	 */
	SELF.prototype._getMetricName = function ( metricName ) {
		if ( metricName.startsWith( METRIC_PREFIX ) ) {
			return metricName;
		}

		return METRIC_PREFIX + metricName;
	};

	/**
	 * @private
	 * @param {string} name
	 * @param {string} value
	 * @param {Object.<string,string>} labels
	 * @return {string}
	 */
	SELF.prototype._formatDogstatsd = function ( name, value, labels ) {
		// Example of produced output:
		//
		//   mediawiki_example_thing_total:42|c|#key1:value1,key2:value2
		//
		// See also:
		// * Other producer: Wikimedia\Stats\Formatters\DogStatsdFormatter in MediaWiki core
		// * Consumer: https://github.com/prometheus/statsd_exporter/blob/v0.28.0/pkg/mapper/escape.go#L21
		// * Spec: https://docs.datadoghq.com/developers/dogstatsd/datagram_shell?tab=metrics
		const rLegal = /^[A-Za-z0-9_]+$/;
		let labelStr = '';
		for ( const labelKey in labels ) {
			if ( !rLegal.test( labelKey ) ) {
				throw new TypeError( 'Invalid stat label "' + labelKey + '"' );
			}
			let val = labels[ labelKey ];
			if ( !rLegal.test( val ) ) {
				val = '_invalid_value';
			}
			const labelStart = !labelStr ? encodeURIComponent( '|#' ) : ',';
			labelStr += labelStart + labelKey + ':' + val;
		}

		return name + ':' + value + labelStr;
	};

	/**
	 * Send a beacon request to the target URL. Use the browser's beacon API where
	 * available so that we don't try and read the response (which fails with an error)
	 *
	 * @param {string} url
	 */
	SELF.prototype._sendBeacon = function ( url ) {
		if ( !navigator || !navigator.sendBeacon ) {
			// Don't send the beacon request if the API is absent. We'll lose
			// the tracking, but that's not so bad.
			return;
		}
		navigator.sendBeacon( url );
	};

	return SELF;

}() );
