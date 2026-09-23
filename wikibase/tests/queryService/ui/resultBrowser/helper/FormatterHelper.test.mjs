import { FormatterHelper } from '../../../../../queryService/ui/resultBrowser/helper/FormatterHelper.mjs';
import { Options } from '../../../../../queryService/ui/resultBrowser/helper/Options.mjs';
import { RdfNamespaces } from '../../../../../queryService/RdfNamespaces.mjs';

( function ( QUnit ) {
	'use strict';

	QUnit.module( 'wikibase.queryService.ui.resultBrowser.helper' );

	FormatterHelper.initMoment();

	const helper = new FormatterHelper();

	QUnit.test( 'Setup', function ( assert ) {
		assert.expect( 1 );

		assert.ok( helper instanceof FormatterHelper );
	} );

	QUnit.test( 'parseDate', function ( assert ) {
		const testCases = [
			[ '2016-12-31', '2016-12-31' ],
			[ '2016-12-31T00:00:00', '2016-12-31' ],

			// Testing the supported range
			[ '-1000000-12-31T00:00:00Z', 'Invalid date' ],
			[ '-271821-01-01T00:00:00Z', 'Invalid date' ],
			[ '-271820-01-01T00:00:00Z', '-271820-01-01' ],
			[ '-2016-12-31T00:00:00Z', '-2016-12-31' ],
			[ '-1-12-31T00:00:00Z', '-0001-12-31' ],
			[ '+0-00-00T00:00:00Z', 'Invalid date' ],
			[ '+1-12-31T00:00:00Z', '0001-12-31' ],
			[ '+2016-12-31T00:00:00Z', '2016-12-31' ],
			[ '+275760-01-01T00:00:00Z', '275760-01-01' ],
			[ '+275761-01-01T00:00:00Z', 'Invalid date' ],
			[ '+1000000-12-31T00:00:00Z', 'Invalid date' ]
		];

		assert.expect( testCases.length );

		testCases.forEach( function ( testCase ) {
			const result = helper.parseDate( testCase[ 0 ] );
			assert.strictEqual( result.format( 'YYYY-MM-DD' ), testCase[1] );
		} );
	} );

	QUnit.test( '_formatDate', function ( assert ) {
		const testCases = [
			[ '-1000000-12-31T00:00:00Z', '1000001 BCE' ],
			[ '-275760-01-01T00:00:00Z', '275761 BCE' ],
			[ '-275759-01-01T00:00:00Z', '1 January 275760 BCE' ],
			[ '-2016-12-31T00:00:00Z', '31 December 2017 BCE' ],
			[ '-2016-00-00T00:00:00Z', '2017 BCE' ],
			[ '-1-12-31T00:00:00Z', '31 December 0002 BCE' ],
			[ '0-00-00T00:00:00Z', '0001 BCE' ],
			[ '+0-00-00T00:00:00Z', '0001 BCE' ],
			[ '+000000-00-00T00:00:00Z', '0001 BCE' ],
			[ '+1-12-31T00:00:00Z', '31 December 0001' ],
			[ '+2016-00-00T00:00:00Z', '2016' ],
			[ '+2016-12-31T00:00:00Z', '31 December 2016' ],
			[ '+275760-01-01T00:00:00Z', '1 January 275760' ],
			[ '+275761-01-01T00:00:00Z', '275761' ],
			[ '+1000000-12-31T00:00:00Z', '1000000' ]
		];

		assert.expect( testCases.length );

		testCases.forEach( function ( testCase ) {
			assert.strictEqual( helper._formatDate( testCase[0] ), testCase[1] );
		} );
	} );

	QUnit.test( 'abbreviateUri', function ( assert ) {
		const namespaces = RdfNamespaces.NAMESPACE_SHORTCUTS;
		const testCases = [];

		for ( const groupName in namespaces ) {
			const group = namespaces[ groupName ];
			for ( const prefixName in group ) {
				const prefixUri = group[ prefixName ];
				testCases.push( [ prefixUri, prefixName + ':' ] );
			}
		}

		assert.expect( testCases.length + 1 );

		assert.ok( testCases.length > 0, 'should have at least one test case' );

		testCases.forEach( function ( testCase ) {
			assert.strictEqual( helper.abbreviateUri( testCase[0] ), testCase[1] );
		} );
	} );

	QUnit.test( 'formatValue does not create a link for a dangerous URI scheme', function ( assert ) {
		const dangerousUris = [
			// eslint-disable-next-line no-script-url
			'javascript:alert(1)',
			// eslint-disable-next-line no-script-url
			'JavaScript:alert(1)',
			'data:text/html,<script>alert(1)</script>',
			'DATA:text/html,<script>alert(1)</script>',
			'vbscript:msgbox(1)',
			'file:///etc/passwd'
		];

		assert.expect( dangerousUris.length );

		dangerousUris.forEach( function ( uri ) {
			const $result = helper.formatValue( { type: 'uri', value: uri } );
			assert.strictEqual( $result.find( 'a' ).length, 0, uri );
		} );
	} );

	QUnit.test( 'formatValue still creates a link for a safe URI scheme', function ( assert ) {
		assert.expect( 1 );

		const $result = helper.formatValue( { type: 'uri', value: 'https://www.wikidata.org/' } );
		assert.strictEqual( $result.find( 'a' ).length, 1 );
	} );

	QUnit.test( '_isHiddenField', function ( assert ) {
		helper.setOptions( new Options( {} ) );
		assert.strictEqual( helper._isHiddenField( 'foo' ), false );

		helper.setOptions( new Options( { hide: '?bar' } ) );
		assert.strictEqual( helper._isHiddenField( 'bar' ), true );

		helper.setOptions( new Options( { hide: [ '?bar', '?baz' ] } ) );
		assert.strictEqual( helper._isHiddenField( 'foo' ), false );
		assert.strictEqual( helper._isHiddenField( 'bar' ), true );
		assert.strictEqual( helper._isHiddenField( 'baz' ), true );

		helper.setOptions( new Options( {} ) );
	} );

}( QUnit ) );
