import { RdfNamespaces } from '../../queryService/RdfNamespaces.mjs';
import { FormatterHelper } from '../../queryService/ui/resultBrowser/helper/FormatterHelper.mjs';
import { QuerySamples } from '../../queryService/api/QuerySamples.mjs';
import { Wikibase } from '../../queryService/api/Wikibase.mjs';
import { Sparql } from '../../queryService/api/Sparql.mjs';

( function ( $, QUnit, sinon ) {
	'use strict';

	QUnit.module( 'Sophox customizations', ( hooks ) => {
		hooks.afterEach( () => {
			sinon.restore();
		} );

		QUnit.module( 'RdfNamespaces' );

		QUnit.test( 'OSM prefixes', ( assert ) => {
			const prefixes = RdfNamespaces.ALL_PREFIXES;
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
				RdfNamespaces.ALL_PREFIXES.geof,
				'http://www.opengis.net/def/function/geosparql/'
			);
		} );

		QUnit.test( 'standard prefixes are full PREFIX lines for the known namespaces', ( assert ) => {
			const standard = RdfNamespaces.STANDARD_PREFIXES;
			const all = RdfNamespaces.ALL_PREFIXES;
			Object.keys( standard ).forEach( ( prefix ) => {
				assert.strictEqual( standard[prefix], 'PREFIX ' + prefix + ': <' + all[prefix] + '>', prefix );
			} );
			[ 'osmnode', 'osmway', 'osmrel', 'osmt', 'osmm', 'osmgeom', 'geo', 'geof' ].forEach( ( prefix ) => {
				assert.ok( standard[prefix], prefix + ' is a standard prefix' );
			} );
		} );

		QUnit.test( 'the OSM wiki entities drive autocompletion', ( assert ) => {
			const map = RdfNamespaces.getPrefixMap( RdfNamespaces.ENTITY_TYPES );
			assert.strictEqual( map.osmd, 'item' );
			assert.strictEqual( map.osmdt, 'property' );
		} );

		QUnit.test( 'abbreviateUri uses the OSM prefixes', ( assert ) => {
			const helper = new FormatterHelper();
			assert.strictEqual( helper.abbreviateUri( 'https://www.openstreetmap.org/node/123' ), 'osmnode:123' );
			assert.strictEqual( helper.abbreviateUri( 'https://wiki.openstreetmap.org/wiki/Key:name' ), 'osmt:name' );
		} );

		QUnit.module( 'FormatterHelper' );

		QUnit.test( 'OSM objects get an iD edit link', ( assert ) => {
			const helper = new FormatterHelper();
			const $html = helper.formatValue( { type: 'uri', value: 'https://www.openstreetmap.org/relation/55' } );
			const $edit = $html.find( 'a.label' );
			assert.strictEqual( $edit.length, 1 );
			assert.strictEqual( $edit.attr( 'href' ), 'https://www.openstreetmap.org/edit?editor=id&relation=55' );

			const $other = helper.formatValue( { type: 'uri', value: 'https://www.openstreetmap.org/user/bob' } );
			assert.strictEqual( $other.find( 'a.label' ).length, 0 );
		} );

		QUnit.module( 'api.QuerySamples' );

		const samplesSettings = {
			server: 'https://wiki.openstreetmap.org/',
			apiPath: 'w/api.php',
			pageTitle: 'Sophox/Example_queries/Raw',
			pagePathElement: 'wiki/'
		};

		QUnit.test( 'extracts OSM keys as tags next to Wikibase IDs', ( assert ) => {
			const samples = new QuerySamples( 'en', samplesSettings );
			assert.deepEqual(
				samples._extractTagsFromSPARQL( 'SELECT * { ?x osmt:name ?n; osmm:loc ?l; wdt:P31 wd:Q5 . ?y osmway:5 [] }' ),
				[ 'P31', 'Q5', 'osmt:name', 'osmm:loc' ]
			);
			assert.deepEqual( samples._extractTagsFromSPARQL( 'SELECT * {}' ), [] );
		} );

		QUnit.test( 'parses the markup of the OSM wiki example page without loading its images', ( assert ) => {
			// Shape of https://wiki.openstreetmap.org/wiki/Sophox/Example_queries/Raw as returned by action=parse
			const html =
				'<div class="mw-parser-output">' +
				'<p><img src="/w/images/should-not-be-requested.png" alt=""></p>' +
				'<div class="mw-heading mw-heading2"><h2 id="Places">Places</h2></div>' +
				'<div class="mw-heading mw-heading3"><h3 id="place.3D.2A"><code><bdi>place</bdi>=*</code></h3></div>' +
				'<p>Displays places.</p>' +
				'<div><div class="mw-highlight mw-highlight-lang-sparql"><pre>SELECT * WHERE {\n  ?place osmt:place ?type.\n}\nLIMIT 50\n</pre></div></div>' +
				'<div class="mw-heading mw-heading2"><h2 id="Metadata">Metadata</h2><span class="mw-editsection">[edit]</span></div>' +
				'<div class="mw-heading mw-heading3"><h3 id="Users">Users</h3></div>' +
				'<div><div class="mw-highlight"><pre>SELECT ?u { ?x osmm:user ?u }</pre></div></div>' +
				'</div>';
			const samples = new QuerySamples( 'en', samplesSettings );
			const examples = samples._parseHTML( html );

			assert.strictEqual( examples.length, 2 );
			assert.strictEqual( examples[0].title, 'place=*' );
			assert.strictEqual( examples[0].category, 'Places' );
			assert.strictEqual( examples[0].query, 'SELECT * WHERE {\n  ?place osmt:place ?type.\n}\nLIMIT 50' );
			assert.deepEqual( examples[0].tags, [ 'osmt:place' ] );
			assert.ok( examples[0].href.startsWith( 'https://wiki.openstreetmap.org/wiki/Special:MyLanguage/Sophox/Example_queries/Raw#' ) );
			assert.strictEqual( examples[1].title, 'Users' );
			assert.strictEqual( examples[1].category, 'Metadata' );
			assert.deepEqual( examples[1].tags, [ 'osmm:user' ] );
		} );

		QUnit.module( 'api.Wikibase getLabels' );

		QUnit.test( 'labels OSM identifiers without calling the API', async ( assert ) => {
			const ajax = sinon.stub( $, 'ajax' );
			const api = new Wikibase( 'https://example.com/w/api.php' );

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
			const api = new Wikibase( 'https://example.com/w/api.php' );

			const data = await api.getLabels( [ 'Q42', 'osmt:name' ] );

			assert.strictEqual( ajax.callCount, 1 );
			assert.ok( /[?&]ids=Q42(&|$)/.test( ajax.firstCall.args[0].url ), ajax.firstCall.args[0].url );
			assert.strictEqual( data.entities.Q42.labels.en.value, 'x' );
			assert.strictEqual( data.entities['osmt:name'].labels.en.value, 'name tag' );
		} );

		QUnit.module( 'api.Sparql data updated' );

		QUnit.test( 'the status query reads dateModified from the configured subject', ( assert ) => {
			const ajax = sinon.stub( $, 'ajax' ).returns( $.Deferred() );
			new Sparql( '/sparql', 'en', 'qlever', 'https://www.openstreetmap.org' ).queryDataUpdatedTime();
			assert.ok( decodeURIComponent( ajax.firstCall.args[0] ).includes( '<https://www.openstreetmap.org> schema:dateModified' ) );

			new Sparql( '/sparql', 'en', 'qlever' ).queryDataUpdatedTime();
			assert.ok( decodeURIComponent( ajax.secondCall.args[0] ).includes( '<http://www.wikidata.org> schema:dateModified' ) );
		} );

		QUnit.test( 'the wiki data time is asked for with its own subject', ( assert ) => {
			const ajax = sinon.stub( $, 'ajax' ).returns( $.Deferred() );
			const api = new Sparql( '/sparql', 'en', 'qlever', 'https://www.openstreetmap.org', 'https://wiki.openstreetmap.org' );
			assert.strictEqual( api.getWikiUpdatedSubject(), 'https://wiki.openstreetmap.org' );
			api.queryDataUpdatedTime( api.getWikiUpdatedSubject() );
			assert.ok( decodeURIComponent( ajax.firstCall.args[0] ).includes( '<https://wiki.openstreetmap.org> schema:dateModified' ) );
			assert.strictEqual( new Sparql( '/sparql', 'en', 'qlever' ).getWikiUpdatedSubject(), null, 'none unless configured' );
		} );
	} );

}( jQuery, QUnit, sinon ) );
