import { EditorResultBrowser } from '../../../../queryService/ui/resultBrowser/EditorResultBrowser.mjs';

( function ( QUnit ) {
	'use strict';

	QUnit.module( 'wikibase.queryService.ui.resultBrowser.EditorResultBrowser' );

	const WKT = 'http://www.opengis.net/ont/geosparql#wktLiteral';
	const id = { type: 'uri', value: 'https://www.openstreetmap.org/node/123' };
	const loc = { type: 'literal', datatype: WKT, value: 'Point(1 2)' };

	QUnit.test( 'offered in the view menu only with an OSM id and a location', function ( assert ) {
		let erb = new EditorResultBrowser();
		assert.false( erb.isDrawable(), 'nothing seen yet' );
		assert.true( erb.visit( id, 'id' ), 'wants more values after the id' );
		assert.false( erb.isDrawable(), 'an id alone is not enough' );
		assert.false( erb.visit( loc, 'loc' ), 'needs no more values' );
		assert.true( erb.isDrawable(), 'drawable with an id and a loc' );

		erb = new EditorResultBrowser();
		erb.visit( { type: 'uri', value: 'http://www.wikidata.org/entity/Q42' }, 'id' );
		erb.visit( loc, 'loc' );
		assert.false( erb.isDrawable(), 'not drawable when the id is not an OSM object' );

		erb = new EditorResultBrowser();
		erb.visit( id, 'osm' );
		erb.visit( loc, 'location' );
		assert.false( erb.isDrawable(), 'not drawable without the id and loc column names' );

		erb = new EditorResultBrowser();
		erb.visit( id, 'id' );
		erb.visit( { type: 'literal', value: 'Point(1 2)' }, 'loc' );
		assert.false( erb.isDrawable(), 'not drawable when loc is not a geo literal' );
	} );
}( QUnit ) );
