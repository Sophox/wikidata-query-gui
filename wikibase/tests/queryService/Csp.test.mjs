( function ( $, QUnit ) {
	'use strict';

	QUnit.module( 'Content Security Policy (production/nginx.conf)' );

	/**
	 * @return {Promise<Object.<string,string[]>>} directive name => sources
	 */
	async function getPolicy() {
		const conf = await ( await fetch( '../../production/nginx.conf' ) ).text();
		const header = /default "(default-src [^"]+)"/.exec( conf );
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

	QUnit.test( 'allows the map tiles and the URL shortener frame', async ( assert ) => {
		const policy = await getPolicy();
		assert.ok( policy['img-src'].includes( 'https://tile.openstreetmap.org' ) );
		assert.ok( policy['frame-src'].includes( 'https://tinyurl.com' ) );
	} );

	QUnit.test( 'only the embeddable page may be framed by other sites', async ( assert ) => {
		const policy = await getPolicy();
		assert.deepEqual( policy['frame-ancestors'], [ '$sophox_frame_ancestors' ] );
		const conf = await ( await fetch( '../../production/nginx.conf' ) ).text();
		assert.ok( /default "'self'";\s+\/embed\.html "\*";/.test( conf ) );
	} );

	QUnit.test( 'every location sends the policy', async ( assert ) => {
		const conf = await ( await fetch( '../../production/nginx.conf' ) ).text();
		const locations = conf.split( /^\s+location /m ).slice( 1 );
		assert.ok( locations.length >= 3 );
		for ( const location of locations ) {
			assert.ok( location.includes( 'add_header Content-Security-Policy $sophox_csp always;' ), location.split( '\n' )[0] );
		}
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
