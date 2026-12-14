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

	QUnit.module( '_initDataUpdated', {
		beforeEach: function () {
			this.$label = $( '<span>' ).addClass( 'dataUpdated' ).appendTo( 'body' );
			this.stubInterval = sinon.stub( window, 'setInterval' );
			// the i18n plugin is not loaded in the unit tests
			this.originalI18n = $.i18n;
			$.i18n = ( key, ...params ) => key + ' ' + params.join( ' ' );
			this.requests = [];
			this.app = Object.create( App.prototype );
			this.app._sparqlApi = {
				queryDataUpdatedTime: () => {
					const deferred = $.Deferred();
					this.requests.push( deferred );
					return deferred;
				}
			};
		},
		afterEach: function () {
			this.$label.popover( 'destroy' ).remove();
			$( '.popover' ).remove();
			this.stubInterval.restore();
			$.i18n = this.originalI18n;
		}
	} );

	QUnit.test( 'badge is updated by the first answer', function ( assert ) {
		this.app._initDataUpdated();
		assert.strictEqual( this.requests.length, 1, 'asks for the status once on load' );

		this.requests[0].resolve( 'noon', 30 );
		assert.ok( this.$label.find( 'a.badge.list-group-item-success' ).length === 1, 'fresh data is green' );
		assert.strictEqual( $( '.popover' ).length, 0, 'no popover without the pointer' );
	} );

	QUnit.test( 'hovering sends one request and shows the popover once the answer arrives', function ( assert ) {
		this.app._initDataUpdated();
		this.requests[0].resolve( 'noon', 30 );
		this.requests.length = 0;

		this.$label.trigger( 'mouseenter' );
		assert.strictEqual( this.requests.length, 1, 'one request per hover' );
		assert.strictEqual( $( '.popover.in' ).length, 1, 'the previous answer is shown at once' );
		assert.strictEqual( $( '.popover-title' ).text(), 'noon' );

		this.requests[0].resolve( '1:00 PM, Dec 1, 2026', 60 * 20 );
		assert.strictEqual( $( '.popover.in' ).length, 1, 'still shown, without a second mouseenter' );
		assert.strictEqual( $( '.popover-title' ).text(), '1:00 PM, Dec 1, 2026', 'and refreshed by the new answer' );
		assert.ok( $( '.popover-content .badge' ).text().length > 0, 'content has the age' );
		assert.ok( this.$label.find( 'a.badge.list-group-item-danger' ).length === 1, 'the same answer updates the badge' );
		assert.strictEqual( this.requests.length, 1, 'still just one request' );

		this.$label.trigger( 'mouseleave' );
		assert.strictEqual( $( '.popover.in' ).length, 0, 'hidden when the pointer leaves' );

		this.$label.trigger( 'mouseenter' );
		assert.strictEqual( this.requests.length, 2, 'the next hover asks again' );
		this.requests[1].resolve( 'noon', 30 );
		assert.strictEqual( $( '.popover.in' ).length, 1, 'and shows the popover again' );
	} );

	QUnit.test( 'no popover when the pointer left before the answer', function ( assert ) {
		this.app._initDataUpdated();
		this.requests[0].resolve( 'noon', 30 );
		this.requests.length = 0;

		this.$label.trigger( 'mouseenter' );
		this.$label.trigger( 'mouseleave' );
		assert.strictEqual( $( '.popover.in' ).length, 0 );
		this.requests[0].resolve( 'noon', 30 );
		assert.strictEqual( $( '.popover.in' ).length, 0, 'the late answer does not bring it back' );
	} );

	QUnit.test( 'hovering during the initial request reuses it', function ( assert ) {
		this.app._initDataUpdated();
		this.$label.trigger( 'mouseenter' );
		assert.strictEqual( this.requests.length, 1, 'no second request while one is in flight' );
		assert.strictEqual( $( '.popover.in' ).length, 0, 'nothing to show before the first answer' );

		this.requests[0].resolve( 'noon', 30 );
		assert.strictEqual( $( '.popover.in' ).length, 1 );
	} );

	QUnit.test( 'popover tells when the service does not answer', function ( assert ) {
		this.app._initDataUpdated();
		this.requests[0].reject();
		this.requests.length = 0;

		this.$label.trigger( 'mouseenter' );
		this.requests[0].reject();
		assert.strictEqual( $( '.popover.in' ).length, 1 );
		assert.strictEqual( $( '.popover-content' ).text(), '[unable to connect]' );
	} );

	QUnit.test( 'a second badge has its own limits, glyph and message', function ( assert ) {
		const $wiki = $( '<span>' ).addClass( 'wikiDataUpdated' ).appendTo( 'body' );
		const subjects = [];
		this.app._sparqlApi.queryDataUpdatedTime = ( subject ) => {
			subjects.push( subject );
			const deferred = $.Deferred();
			this.requests.push( deferred );
			return deferred;
		};
		this.app._initDataUpdated( {
			selector: '.wikiDataUpdated',
			subject: 'https://wiki.example',
			successWithin: 3 * 86400,
			warningWithin: 7 * 86400,
			icon: 'glyphicon-book',
			message: 'wiki-message'
		} );
		assert.deepEqual( subjects, [ 'https://wiki.example' ], 'asks for the time of its own subject' );

		this.requests[0].resolve( 'noon', 2 * 86400 );
		assert.strictEqual( $wiki.find( 'a.badge.glyphicon-book.list-group-item-success' ).length, 1, 'two days old is green' );
		$wiki.trigger( 'mouseenter' );
		this.requests[1].resolve( 'noon', 5 * 86400 );
		assert.strictEqual( $wiki.find( 'a.badge.list-group-item-warning' ).length, 1, 'five days old is yellow' );
		assert.ok( $( '.popover-content' ).text().indexOf( 'wiki-message' ) === 0, 'with its own message' );
		$wiki.trigger( 'mouseleave' );
		$wiki.trigger( 'mouseenter' );
		this.requests[2].resolve( 'noon', 9 * 86400 );
		assert.strictEqual( $wiki.find( 'a.badge.list-group-item-danger' ).length, 1, 'nine days old is red' );

		$wiki.popover( 'destroy' ).remove();
	} );

}( jQuery, QUnit, sinon, download ) );
