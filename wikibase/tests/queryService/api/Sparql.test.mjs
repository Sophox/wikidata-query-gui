import { Sparql } from '../../../queryService/api/Sparql.mjs';

( function ( $, QUnit, sinon ) {
	'use strict';

	QUnit.module( 'wikibase.queryService.ui.editor.hint.Rdf' );

	QUnit.test( 'engine configuration and isBlazegraphCompatible getter', function ( assert ) {
		const testCases = [
			[ null, true ],
			[ 'blazegraph', true ],
			[ 'qlever', false ]
		];
		for ( const [ engine, expected ] of testCases ) {
			const sparqlApi = new Sparql( '/', null, engine );
			assert.strictEqual( sparqlApi.isBlazegraphCompatible(), expected, engine );
		}
	} );

}( jQuery, QUnit, sinon ) );
