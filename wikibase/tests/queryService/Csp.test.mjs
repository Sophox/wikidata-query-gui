( function ( $, QUnit ) {
	'use strict';

	QUnit.module( 'Content Security Policy (production/service-vhost.conf)' );

	/**
	 * @return {Promise<Object.<string,string[]>>} directive name => sources
	 */
	async function getPolicy() {
		const conf = await ( await fetch( '../../production/service-vhost.conf' ) ).text();
		const header = /Header always set Content-Security-Policy "([^"]+)"/.exec( conf );
		const policy = {};
		for ( const directive of header[1].split( ';' ) ) {
			const [ name, ...sources ] = directive.trim().split( /\s+/ );
			policy[name] = sources;
		}
		return policy;
	}

	QUnit.test( 'allows the hosts that custom-config.json names', async ( assert ) => {
		const policy = await getPolicy();
		const config = await ( await fetch( '../../custom-config.json' ) ).json();
		const hosts = [
			config.api.wikibase.uri,
			config.api.examples.server,
			config.api.osm.baseurl,
			config.api.osm.apiurl
		].map( ( url ) => new URL( url ).origin );

		for ( const host of hosts ) {
			assert.ok( policy['connect-src'].includes( host ), host + ' is in connect-src' );
		}
		assert.ok( policy['connect-src'].includes( '\'self\'' ), '/sparql is same origin' );
	} );

	QUnit.test( 'allows the map tiles', async ( assert ) => {
		const policy = await getPolicy();
		assert.ok( policy['img-src'].includes( 'https://tile.openstreetmap.org' ) );
		assert.ok( policy['img-src'].includes( 'https://maps.wikimedia.org' ) );
	} );

	QUnit.test( 'has nothing Wikidata specific', async ( assert ) => {
		const policy = await getPolicy();
		for ( const [ name, sources ] of Object.entries( policy ) ) {
			assert.notOk( sources.some( ( source ) => /wikidata\.org/.test( source ) ), name + ' has no Wikidata origin' );
		}
	} );

	QUnit.test( 'does not allow inline scripts', async ( assert ) => {
		const policy = await getPolicy();
		assert.deepEqual( policy['script-src'], [ '\'self\'' ] );
		assert.deepEqual( policy['default-src'], [ '\'none\'' ] );
	} );

}( jQuery, QUnit ) );
