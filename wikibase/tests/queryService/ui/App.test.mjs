import { App } from '../../../queryService/ui/App.mjs';
import { RdfNamespaces } from '../../../queryService/RdfNamespaces.mjs';

( function ( $, QUnit, sinon, download ) {
	'use strict';

	QUnit.module( 'wikibase.queryService.ui.App' );

	QUnit.test( 'DownloadJS works with utf-8 ', function ( assert ) {
		const stubAppendChild = sinon.stub( window.document.body, 'appendChild' );
		const stubSetTimeout = sinon.stub( window, 'setTimeout' );
		const data = '{ "foo": "testöäüРоссийская中华人民共和国😀🤩𝄞😈" }';
		const filename = 'file.json';
		const mimetype = 'application/json;charset=utf-8';
		const done = assert.async();

		// download.js uses body.appendChild(), so stub that for our test
		stubAppendChild.callsFake( function ( a ) {
			const url = $( a ).attr( 'href' );

			$.ajax( { url, dataType: 'text' } ).then( function ( response ) {
				assert.strictEqual( data, response, 'original data and blob data should be the same' );

				URL.revokeObjectURL( url );
				stubAppendChild.restore();
				window.document.body.appendChild( a );
				done();
			} );
		} );

		// download.js also calls setTimeout(), with a delay that is sometimes too short
		// (before our $.ajax() is complete); just increase the delay a bit
		stubSetTimeout.callsFake( function ( callback, delay ) {
			stubSetTimeout.restore();
			setTimeout( callback, delay + 1000 );
		} );

		download( data, filename, mimetype );
	} );

	QUnit.test( '_updateTitle', function ( assert ) {
		const originalTitle = document.title;
		try {
			document.title = '_updateTitle test';
			const app = Object.create( App.prototype );
			let query = '';
			app._editor = {
				getValue: function () {
					return query;
				}
			};
			app._originalDocumentTitle = document.title;

			query = '#title:custom title\nASK{}';
			app._updateTitle();
			assert.strictEqual( document.title, 'custom title - _updateTitle test' );

			query = '#defaultView:Map\n#title:other title\nASK{}';
			app._updateTitle();
			assert.strictEqual( document.title, 'other title - _updateTitle test' );

			query = 'ASK{}';
			app._updateTitle();
			assert.strictEqual( document.title, '_updateTitle test' );
		} finally {
			document.title = originalTitle;
		}
	} );

	QUnit.test( '_initRdfNamespaces', function ( assert ) {
		const app = Object.create( App.prototype );
		app._sparqlApi = {};

		const $container = $( '<div>' )
			.addClass( 'namespace-shortcuts' )
			.appendTo( 'body' );

		// Derived from the configured namespaces, so that adding a namespace category (e.g. Sophox's OSM ones) does not break this test
		const expectedCounts = ( isBlazegraphCompatible ) => {
			const categories = Object.keys( RdfNamespaces.NAMESPACE_SHORTCUTS )
				.filter( ( category ) => isBlazegraphCompatible || category !== 'Blazegraph' );
			const options = categories.reduce( ( sum, category ) => sum + 1 + Object.keys( RdfNamespaces.NAMESPACE_SHORTCUTS[category] ).length, 0 );
			return [ isBlazegraphCompatible, categories.length, options ];
		};
		const testCases = [
			expectedCounts( true ),
			expectedCounts( false )
		];
		for ( const [ isBlazegraphCompatible, expectedSelects, expectedOptions ] of testCases ) {
			$container.empty();

			app._sparqlApi.isBlazegraphCompatible = () => isBlazegraphCompatible;
			app._initRdfNamespaces();

			assert.strictEqual( $container.find( 'select' ).length, expectedSelects );
			assert.strictEqual( $container.find( 'option' ).length, expectedOptions );
		}

		$container.remove();
	} );

}( jQuery, QUnit, sinon, download ) );
