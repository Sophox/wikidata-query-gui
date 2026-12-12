( function ( $, QUnit, sinon, wb ) {
	'use strict';

	QUnit.module( 'Sophox customizations', ( hooks ) => {
		hooks.afterEach( () => {
			sinon.restore();
		} );

		QUnit.module( 'RdfNamespaces' );

		QUnit.test( 'OSM prefixes', ( assert ) => {
			const prefixes = wb.queryService.RdfNamespaces.ALL_PREFIXES;
			assert.strictEqual( prefixes.osmnode, 'https://www.openstreetmap.org/node/' );
			assert.strictEqual( prefixes.osmway, 'https://www.openstreetmap.org/way/' );
			assert.strictEqual( prefixes.osmrel, 'https://www.openstreetmap.org/relation/' );
			assert.strictEqual( prefixes.osmt, 'https://wiki.openstreetmap.org/wiki/Key:' );
			assert.strictEqual( prefixes.osmm, 'https://www.openstreetmap.org/meta/' );
			assert.strictEqual( prefixes.osmgeom, 'https://www.openstreetmap.org/geom/' );
			assert.strictEqual( prefixes.osmd, 'http://wiki.openstreetmap.org/entity/' );
			assert.strictEqual( prefixes.osmpq, 'http://wiki.openstreetmap.org/prop/qualifier/' );
		} );

		QUnit.test( 'geof is the GeoSPARQL 1.1 namespace', ( assert ) => {
			assert.strictEqual(
				wb.queryService.RdfNamespaces.ALL_PREFIXES.geof,
				'http://www.opengis.net/def/function/geosparql/'
			);
		} );

		QUnit.test( 'standard prefixes are full PREFIX lines for the known namespaces', ( assert ) => {
			const standard = wb.queryService.RdfNamespaces.STANDARD_PREFIXES,
				all = wb.queryService.RdfNamespaces.ALL_PREFIXES;
			[ 'osmnode', 'osmway', 'osmrel', 'osmt', 'osmm', 'osmgeom', 'geo', 'geof' ].forEach( ( prefix ) => {
				assert.strictEqual( standard[prefix], 'PREFIX ' + prefix + ': <' + all[prefix] + '>' );
			} );
			Object.keys( standard ).forEach( ( prefix ) => {
				assert.strictEqual( standard[prefix], 'PREFIX ' + prefix + ': <' + all[prefix] + '>', prefix );
			} );
		} );

		QUnit.test( 'abbreviateUri uses the OSM prefixes', ( assert ) => {
			const helper = new wb.queryService.ui.resultBrowser.helper.FormatterHelper();
			assert.strictEqual( helper.abbreviateUri( 'https://www.openstreetmap.org/node/123' ), 'osmnode:123' );
			assert.strictEqual( helper.abbreviateUri( 'https://wiki.openstreetmap.org/wiki/Key:name' ), 'osmt:name' );
		} );

		QUnit.module( 'FormatterHelper' );

		QUnit.test( 'OSM objects get an iD edit link', ( assert ) => {
			const helper = new wb.queryService.ui.resultBrowser.helper.FormatterHelper();
			const $html = helper.formatValue( { type: 'uri', value: 'https://www.openstreetmap.org/relation/55' } );
			const $edit = $html.find( 'a.label' );
			assert.strictEqual( $edit.length, 1 );
			assert.strictEqual( $edit.attr( 'href' ), 'https://www.openstreetmap.org/edit?editor=id&relation=55' );

			const $other = helper.formatValue( { type: 'uri', value: 'https://www.openstreetmap.org/user/bob' } );
			assert.strictEqual( $other.find( 'a.label' ).length, 0 );
		} );

		QUnit.module( 'api.QuerySamples' );

		QUnit.test( 'extracts OSM keys as tags next to Wikibase IDs', ( assert ) => {
			const samples = new wb.queryService.api.QuerySamples( 'en', {
				server: 'https://wiki.openstreetmap.org/',
				apiPath: 'w/api.php',
				pageTitle: 'Sophox/Example_queries/Raw',
				pagePathElement: 'wiki/'
			} );
			assert.deepEqual(
				samples._extractTagsFromSPARQL( 'SELECT * { ?x osmt:name ?n; osmm:loc ?l; wdt:P31 wd:Q5 . ?y osmway:5 [] }' ),
				[ 'P31', 'Q5', 'osmt:name', 'osmm:loc' ]
			);
			assert.deepEqual( samples._extractTagsFromSPARQL( 'SELECT * {}' ), [] );
		} );

		QUnit.module( 'api.Wikibase getLabels' );

		QUnit.test( 'labels OSM identifiers without calling the API', async ( assert ) => {
			const ajax = sinon.stub( $, 'ajax' );
			const api = new wb.queryService.api.Wikibase( 'https://example.com/w/api.php' );

			const data = await api.getLabels( [ 'osmt:name', 'osmnode:5', 'osmway:6', 'osmrel:7', 'osmm:loc', 'osmm:other' ] );

			assert.strictEqual( ajax.callCount, 0 );
			const label = ( id ) => data.entities[id].labels.en.value;
			assert.strictEqual( label( 'osmt:name' ), 'name tag' );
			assert.strictEqual( label( 'osmnode:5' ), 'node #5' );
			assert.strictEqual( label( 'osmway:6' ), 'way #6' );
			assert.strictEqual( label( 'osmrel:7' ), 'relation #7' );
			assert.strictEqual( label( 'osmm:loc' ), 'center point' );
			assert.strictEqual( label( 'osmm:other' ), '' );
		} );

		QUnit.test( 'asks the wiki only for real entity IDs', async ( assert ) => {
			const ajax = sinon.stub( $, 'ajax' ).returns( Promise.resolve( { entities: { Q42: { labels: { en: { value: 'x' } } } } } ) );
			const api = new wb.queryService.api.Wikibase( 'https://example.com/w/api.php' );

			const data = await api.getLabels( [ 'Q42', 'osmt:name' ] );

			assert.strictEqual( ajax.callCount, 1 );
			assert.ok( /[?&]ids=Q42(&|$)/.test( ajax.firstCall.args[0].url ), ajax.firstCall.args[0].url );
			assert.strictEqual( data.entities.Q42.labels.en.value, 'x' );
			assert.strictEqual( data.entities['osmt:name'].labels.en.value, 'name tag' );
		} );
	} );

}( jQuery, QUnit, sinon, wikibase ) );
