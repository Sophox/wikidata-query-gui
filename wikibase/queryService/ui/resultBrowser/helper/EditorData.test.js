/* eslint-disable no-script-url */
const assert = require( 'assert' );
const ED = require( './EditorData.js' );
const deepEqual = assert.deepEqual;

describe( 'EditorData', function () {
	const baseurl = 'https://master.apis.dev.openstreetmap.org';
	const mainWebsite = 'https://master.apis.dev.openstreetmap.org';
	const taskId = 'my-query';
	const comment = 'my comment';
	const baseLayer = 'my base';
	const date1 = '2017-10-21T06:44:31Z';
	const date2 = '2017-10-21T07:44:31Z';
	const date3 = '2017-11-21T06:44:31Z';

	function newLib( opts ) {
		opts = opts || {};
		const inst = new ED( {
			queryOpts: {
				taskId: opts.taskId !== undefined ? opts.taskId : taskId,
				comment: opts.comment || comment,
				labels: opts.labels
			},
			isEditorMode: opts.isEditorMode || false,
			config: {
				api: {
					osm: {
						version: '42.0.0',
						program: 'Tester',
						baseurl: baseurl
					},
					sparql: {
						uri: null
					}
				}
			},
			columns: [ 'id', 'loc', ...( opts.columns || [] ) ]
		} );
		inst.baseLayer = opts.baseLayer || baseLayer;
		return inst;
	}

	function newXml( tags ) {
		return { tag: ED._objToAttr( tags ) };
	}

	it( 'changeset xml', function () {
		const lib = newLib();
		const xml = lib._createChangesetXml();

		// language=HTML
		assert.equal( xml, '<osm><changeset version="42.0.0" generator="Tester">' +
			'<tag k="created_by" v="Tester 42.0.0" />' +
			'<tag k="comment" v="' + comment + '" />' +
			'<tag k="task_id" v="' + taskId + '" />' +
			'<tag k="imagery_used" v="' + baseLayer + '" />' +
			'</changeset></osm>' );
	} );

	it( 'change xml', function () {
		const lib = newLib();
		lib._changesetId = '123';
		const xml = lib._createChangeXml(
			{
				'_id': '4307334408',
				'_changeset': '100',
				'_timestamp': '2017-11-03T23:09:18Z',
				'_version': '8',
				'_visible': 'true',
				'_user': 'nyuriks',
				'_uid': '6041',
				'_lat': '40.7209106',
				'_lon': '-73.9919976',
				tag: [
					{ _k: 'a', _v: 'b' }
				]
			}, 'node' );

		deepEqual( xml, '<osmChange><modify>' +
			'<node id="4307334408" changeset="123" timestamp="2017-11-03T23:09:18Z" version="8" visible="true" user="nyuriks" uid="6041" lat="40.7209106" lon="-73.9919976">' +
			'<tag k="a" v="b" />' +
			'</node>' +
			'</modify></osmChange>' );
	} );

	it( '_findTagIndex', function () {
		assert.throws( function () { return ED._findTagIndex( [], 'foo' ); } );
		assert.throws( function () { return ED._findTagIndex( [ {} ], 'foo' ); } );
		assert.equal( ED._findTagIndex( [ { _k: 'foo' } ], 'foo' ), 0 );
		assert.equal( ED._findTagIndex( [ { _k: 'bar' }, { _k: 'foo' } ], 'foo' ), 1 );
	} );

	it( '_objToAttr', function () {
		deepEqual( ED._objToAttr( {} ), [] );
		deepEqual(
			ED._objToAttr( { a: 'aab', b: 'bbb' } ),
			[ { _k: 'a', _v: 'aab' }, { _k: 'b', _v: 'bbb' } ]
		);
	} );

	describe( '_createChoices', function () {

		let test = function ( oldTags, choices, expectedData, labels ) {
			const columns = [];
			if ( labels ) {
				Object.keys( labels ).forEach( function ( v ) {
					columns.push( 'tag_' + v + '1' );
					columns.push( 'val_' + v + '1' );
				} );
			}
			const lib = newLib( { labels: labels, columns: columns } );
			const actual = lib._createChoices( newXml( oldTags ), choices );
			deepEqual( actual, expectedData );
		};

		it( 'empty', function () { return test( {}, {}, {} ); } );

		it( 'no change', function () {
			return test(
				{ foo: 'bar' },
				{ yes: { foo: 'bar' } },
				{ common: [ { k: 'foo', v: 'bar' } ] }
			);
		} );

		it( 'add', function () {
			return test(
				{ b: 'bar' },
				{ yes: { a: 'foo' } },
				{
					choices: [ {
						add: [ { k: 'a', v: 'foo' } ],
						label: 'this change',
						groupId: 'yes'
					} ],
					common: [ { k: 'b', v: 'bar' } ],
					newXml: { yes: newXml( { b: 'bar', a: 'foo' } ) }
				}
			);
		} );

		it( 'mod', function () {
			return test(
				{ a: 'bar' },
				{ yes: { a: 'foo' } },
				{
					choices: [ {
						mod: [ { k: 'a', oldv: 'bar', v: 'foo' } ],
						label: 'this change',
						groupId: 'yes'
					} ],
					newXml: { yes: newXml( { a: 'foo' } ) }
				}
			);
		} );

		it( 'del', function () {
			return test(
				{ a: 'foo' },
				{ yes: { a: undefined } },
				{
					choices: [ {
						del: [ { k: 'a', oldv: 'foo', v: undefined } ],
						label: 'this change',
						groupId: 'yes'
					} ],
					newXml: { yes: newXml( {} ) }
				}
			);
		} );

		it( 'multi', function () {
			return test(
				{ a: 'aaa', b: 'bbb', c: 'ccc' },
				{
					a: { a: 'aab', d: 'ddd', c: undefined },
					b: { b: 'bbc', e: 'eee', a: undefined }
				},
				{
					choices: [ {
						add: [ { k: 'd', v: 'ddd' } ],
						mod: [ { k: 'a', oldv: 'aaa', v: 'aab' } ],
						del: [ { k: 'c', oldv: 'ccc', v: undefined } ],
						unchanged: [ { k: 'b', v: 'bbb' } ],
						groupId: 'a',
						label: 'group a'
					}, {
						add: [ { k: 'e', v: 'eee' } ],
						mod: [ { k: 'b', oldv: 'bbb', v: 'bbc' } ],
						del: [ { k: 'a', oldv: 'aaa', v: undefined } ],
						unchanged: [ { k: 'c', v: 'ccc' } ],
						groupId: 'b',
						label: 'group b'

					} ],
					newXml: { a: newXml( { a: 'aab', b: 'bbb', d: 'ddd' } ), b: newXml( { b: 'bbc', c: 'ccc', e: 'eee' } ) }
				},
				{ a: 'group a', b: 'group b' }
			);
		} );

	} );

	describe( 'osmXhr', () => {
		it( 'passes the options to osmauth and resolves with the data', async () => {
			const lib = newLib();
			let seen;
			lib._osmauth = { xhr: ( ...args ) => { seen = args; args[args.length - 1]( null, '<osm/>' ); } };
			const opts = { method: 'GET', path: '/api/0.6/user/details' };
			assert.equal( await lib.osmXhr( opts ), '<osm/>' );
			assert.strictEqual( seen[0], opts );
			assert.equal( seen.length, 2 );
		} );

		it( 'rejects with the error', async () => {
			const lib = newLib();
			const err = { status: 401 };
			lib._osmauth = { xhr: ( opts, cb ) => cb( err ) };
			await assert.rejects( lib.osmXhr( {} ), e => e === err );
		} );
	} );

	describe( 'expired token', () => {
		function expired() {
			const lib = newLib();
			lib.loggedOut = false;
			lib._osmauth = {
				authenticated: () => true,
				logout: () => { lib.loggedOut = true; },
				xhr: ( opts, cb ) => cb( { status: 401 } )
			};
			return lib;
		}

		it( 'findOpenChangeset logs out on 401', async () => {
			const lib = expired();
			assert.strictEqual( await lib.findOpenChangeset(), false );
			assert.ok( lib.loggedOut );
		} );

		it( 'getUserInfoAsync(false) logs out on 401', async () => {
			const lib = expired();
			assert.strictEqual( await lib.getUserInfoAsync( false ), false );
			assert.ok( lib.loggedOut );
		} );
	} );

	describe( 'links are only created for http(s) URIs', () => {
		const loc = { datatype: 'http://www.opengis.net/ont/geosparql#wktLiteral', type: 'literal', value: 'Point(1 2)' };

		it( 'rejects unanchored or foreign ids', () => {
			assert.throws( () => ED.parseFeature( { id: { type: 'uri', value: 'javascript:alert(1)//https://www.openstreetmap.org/node/1' }, loc: loc } ) );
			assert.throws( () => ED.parseFeature( { id: { type: 'uri', value: 'https://www.openstreetmap.org/node/1/../x' }, loc: loc } ) );
			assert.throws( () => ED.parseFeature( { id: { type: 'uri', value: 'https://wwwXopenstreetmap.org/node/1' }, loc: loc } ) );
		} );

		it( 'reports an invalid location readably', () => {
			assert.throws( () => ED.parseFeature( { id: { type: 'uri', value: 'https://www.openstreetmap.org/node/1' } } ),
				/node\/1 has invalid location value ''/ );
		} );

		function parse( row ) {
			return newLib( { columns: Object.keys( row ) } )._parseRow( row );
		}

		it( 'javascript: values never become links', () => {
			assert.throws( () => parse( {
				tag_1: { type: 'literal', value: 'k' },
				val_1: { type: 'uri', value: 'javascript:alert(1)//https://en.wikipedia.org/wiki/X' }
			} ) );
			assert.throws( () => parse( {
				tag_1: { type: 'literal', value: 'k' },
				val_1: { type: 'uri', value: 'javascript:alert(1)//http://www.wikidata.org/entity/Q5' }
			} ) );
			assert.throws( () => parse( {
				tag_1: { type: 'uri', value: 'javascript:alert(1)//https://wiki.openstreetmap.org/wiki/Key:x' },
				val_1: { type: 'literal', value: 'v' }
			} ) );
			assert.deepEqual( parse( {
				tag_1: { type: 'literal', value: 'k' },
				val_1: { type: 'literal', value: 'javascript:alert(1)' }
			} ), { yes: { k: 'javascript:alert(1)' } } );
		} );

		it( 'http(s) literals and valid uris still link', () => {
			assert.deepEqual( parse( {
				tag_1: { type: 'literal', value: 'website' },
				val_1: { type: 'literal', value: 'https://example.com/a' }
			} ), { yes: { website: { value: 'https://example.com/a', vlink: 'https://example.com/a' } } } );
		} );
	} );

	it( 'vote option is gone', function () {
		// The vote server was removed; the option is ignored and no vote state is produced
		const lib = newLib();
		assert.strictEqual( lib._vote, undefined );
		assert.strictEqual( lib.saveMyVote, undefined );
		assert.strictEqual( lib._downloadVotes, undefined );
		assert.strictEqual( ED._parseVotes, undefined );
	} );

	describe( 'makeTemplateData', function () {
		const featureId = { type: 'node', id: '123', uid: 'node/123', version: '4' };
		const loggedIn = { authenticated: function () { return true; } };
		const loggedOut = { authenticated: function () { return false; } };

		function make( opts, parsed, savedGroupId, auth ) {
			const lib = newLib( opts );
			lib._osmauth = auth || loggedIn;
			return lib.makeTemplateData( { featureId: featureId, ...parsed }, savedGroupId );
		}

		const modChoice = { groupId: 'yes', label: 'this change', mod: [ { k: 'a', oldv: 'x', v: 'y' } ] };

		it( 'no changes', function () {
			const { templateData, status } = make( {}, { common: [ { k: 'a', v: 'x' } ], choices: [] } );
			assert.equal( status, 'noChanges' );
			assert.equal( templateData.noChanges, true );
			assert.equal( templateData.result.resultText, 'There are no changes for this feature.' );
			deepEqual( templateData.unchanged, [ { k: 'a', v: 'x' } ] );
			assert.equal( templateData.labelOnly, undefined );
		} );

		it( 'logged in - save button only', function () {
			const { templateData, status, newXml } = make( {}, { choices: [ modChoice ], newXml: { yes: {} } } );
			assert.equal( status, 'loaded' );
			assert.equal( templateData.result, undefined );
			assert.equal( templateData.labelOnly, undefined );
			assert.equal( templateData.btnClass, 'save' );
			assert.equal( templateData.btnLabel, 'Save this change' );
			deepEqual( newXml, { yes: {} } );
			// no vote or reject buttons / data
			assert.equal( templateData.no, undefined );
			assert.equal( templateData.yeas, undefined );
			assert.equal( templateData.nays, undefined );
		} );

		it( 'not logged in', function () {
			const { templateData } = make( {}, { choices: [ modChoice ] }, undefined, loggedOut );
			assert.equal( templateData.labelOnly, true );
			assert.equal( templateData.result.resultText, 'Please login' );
		} );

		it( 'editing disabled without a comment', function () {
			const lib = newLib();
			lib.enableWrite = false;
			lib._osmauth = loggedIn;
			const { templateData } = lib.makeTemplateData( { featureId: featureId, choices: [ modChoice ] } );
			assert.equal( templateData.labelOnly, true );
			assert.equal( templateData.result.resultText, 'Editing disabled' );
		} );

		it( 'saved', function () {
			const lib = newLib();
			lib._osmauth = loggedIn;
			lib._changesetId = '77';
			const { templateData, status } = lib.makeTemplateData( { featureId: featureId, choices: [ modChoice ] }, 'yes' );
			assert.equal( status, 'saved' );
			assert.equal( templateData.labelOnly, true );
			assert.equal( templateData.itemClass, 'mpe-item-selected' );
			assert.equal( templateData.result.resultText, 'You have saved this change' );
			assert.equal( templateData.result.changesetId, '77' );
		} );

		it( 'multiple choice', function () {
			const lib = newLib( { labels: { a: 'A', b: 'B' }, columns: [ 'tag_a1', 'val_a1', 'tag_b1', 'val_b1' ] } );
			lib._osmauth = loggedIn;
			const choices = [
				{ groupId: 'a', label: 'A', mod: [ { k: 'a', oldv: 'x', v: 'y' } ] },
				{ groupId: 'b', label: 'B', mod: [ { k: 'a', oldv: 'x', v: 'z' } ] }
			];
			const { templateData } = lib.makeTemplateData( { featureId: featureId, common: [ { k: 'c', v: 'd' } ], choices: choices } );
			assert.equal( templateData.choices.length, 2 );
			assert.deepEqual( templateData.choices.map( function ( c ) { return c.btnClass; } ), [ 'save', 'save' ] );
			deepEqual( templateData.common, { unchanged: [ { k: 'c', v: 'd' } ] } );
		} );
	} );

	describe( 'templates', function () {
		const fs = require( 'fs' );
		const path = require( 'path' );
		const templates = {};
		const re = /<script id="([^"]+)" type="x-tmpl-mustache">([\s\S]*?)<\/script>/g;
		const src = fs.readFileSync( path.join( __dirname, '../../../../../templates.mustache' ), 'utf8' );
		let m;
		while ( ( m = re.exec( src ) ) !== null ) { templates[m[1]] = m[2]; }

		const featureId = { type: 'way', id: '5', uid: 'way/5', version: '2' };

		function render( opts, parsed, savedGroupId ) {
			const lib = newLib( opts );
			lib._osmauth = { authenticated: function () { return true; } };
			lib.init( templates );
			const { templateData } = lib.makeTemplateData( { featureId: featureId, ...parsed }, savedGroupId );
			return lib.renderPopupTemplate( templateData );
		}

		const modChoice = { groupId: 'yes', label: 'this change', mod: [ { k: 'a', oldv: 'x', v: 'y' } ] };

		it( 'all templates are present', function () {
			for ( const id of [ 'popup', 'multipopup', 'wait', 'error', 'header', 'diff', 'toolbar', 'result', 'changeset' ] ) {
				assert.ok( templates[id], id );
			}
		} );

		it( 'popup has a save button and no vote UI', function () {
			const html = render( {}, { choices: [ modChoice ] } );
			assert.ok( html.includes( 'data-action="save"' ), html );
			assert.ok( html.includes( 'https://master.apis.dev.openstreetmap.org/way/5' ) );
			assert.ok( !/vote|data-action="no"|yeas|nays/.test( html ), html );
		} );

		it( 'saved popup links the changeset', function () {
			const lib = newLib();
			lib._changesetId = '99';
			lib._osmauth = { authenticated: function () { return true; } };
			lib.init( templates );
			const { templateData } = lib.makeTemplateData( { featureId: featureId, choices: [ modChoice ] }, 'yes' );
			const html = lib.renderPopupTemplate( templateData );
			assert.ok( html.includes( '/changeset/99' ), html );
			assert.ok( !html.includes( 'data-action' ), html );
		} );

		it( 'toolbar', function () {
			const lib = newLib();
			lib.init( templates );
			assert.ok( lib.renderTemplate( 'toolbar', { mainWebsite: 'https://x' } ).includes( 'data-action="login"' ) );
			const html = lib.renderTemplate( 'toolbar', { mainWebsite: 'https://x', userName: 'bob', changesetId: '5' } );
			assert.ok( html.includes( 'data-action="logout"' ) && html.includes( 'data-action="close-cs"' ), html );
		} );
	} );

	describe( '_parseColumnHeaders', function () {
		const test = function ( columns, expectedData, labels ) {
			const actual = ED._parseColumnHeaders( columns, labels );
			deepEqual( actual, expectedData );
		};
		const error = function ( columns ) { return assert.throws( function () { return test( columns ); } ); };

		it( 'minimum', function () { return test( [ 'id', 'loc' ], {} ); } );
		it( 'missing minimum', function () {
			error( [ 'id' ] );
			error( [ 'loc' ] );
		} );

		it( 'one column', function () { return test( [ 'id', 'loc', 'val_0', 'tag_0' ], { yes: { tag_0: 'val_0' } } ); } );
		it( 'one column - err', function () {
			error( [ 'id', 'loc', 't0' ] );
			error( [ 'id', 'loc', 'v0' ] );
		} );
		it( 'two columns', function () { return test( [ 'id', 'loc', 'val_1', 'tag_1', 'val_5', 'tag_5' ], { yes: { tag_1: 'val_1', tag_5: 'val_5' } } ); } );

		it( 'multiple choice', function () {
			return test( [ 'id', 'loc', 'val_a1', 'tag_a1', 'alabel', 'val_b1', 'tag_b1', 'blabel' ], {
				a: { tag_a1: 'val_a1' },
				b: { tag_b1: 'val_b1' }
			}, { a: 'group a', b: 'group b' } );
		} );
	} );

	describe( '_parseRow', function () {
		it( 'single value', function () {
			const row = {
				tag_1: { type: 'literal', value: 'tag1' },
				val_1: { type: 'literal', value: 'val1' },
				tag_2: { type: 'uri', value: 'https://wiki.openstreetmap.org/wiki/Key:tag2' },
				val_2: { type: 'literal', value: 'val2' },
				tag_3: { type: 'literal', value: 'tag3' },
				val_3: { type: 'uri', value: 'http://www.wikidata.org/entity/Q123' },
				tag_4: { type: 'literal', value: 'tag4' },
				val_4: { type: 'uri', value: 'https://en.wikipedia.org/wiki/My_first_page' },
				tag_10: undefined,
				val_10: { type: 'literal', value: 'val10' },
				tag_11: { type: 'literal', datatype: 'http://www.w3.org/2001/XMLSchema#boolean', value: 'false' },
				val_11: { type: 'literal', value: 'val11' },
				tag_20: { type: 'literal', value: 'tag20' },
				val_20: undefined,
				tag_21: { type: 'literal', value: 'tag21' },
				val_21: { type: 'literal', datatype: 'http://www.w3.org/2001/XMLSchema#boolean', value: 'false' }
			};

			const actual = newLib( { columns: Object.keys( row ) } )._parseRow( row );

			deepEqual( actual, {
				yes: {
					tag1: 'val1',
					tag2: 'val2',
					tag3: {
						value: 'Q123',
						vlink: 'http://www.wikidata.org/entity/Q123'
					},
					tag4: {
						value: 'en:My first page',
						vlink: 'https://en.wikipedia.org/wiki/My_first_page'
					},
					tag20: undefined,
					tag21: undefined
				}
			} );
		} );

		it( 'multiple values', function () {
			const row = {
				tag_a1: { type: 'literal', value: 'tag1' },
				val_a1: { type: 'literal', value: 'val1' },
				tag_b1: { type: 'literal', value: 'tag2' },
				val_b1: { type: 'literal', value: 'val2' }
			};

			const actual = newLib( {
				columns: [ 'tag_a1', 'val_a1', 'tag_b1', 'val_b1' ],
				labels: { a: 'grp A', b: 'grp B' }
			} )._parseRow( row );

			deepEqual( actual, { a: { tag1: 'val1' }, b: { tag2: 'val2' } } );
		} );
	} );

	it( 'parseFeature', function () {
		const rdfRow = {
			id: { type: 'uri', value: 'https://www.openstreetmap.org/node/123' },
			loc: {
				datatype: 'http://www.opengis.net/ont/geosparql#wktLiteral',
				type: 'literal',
				value: 'Point(-75.0 43.0)'
			}
		};
		deepEqual( ED.parseFeature( rdfRow ),
			{
				coordinates: [ -75, 43 ],
				id: { id: '123', type: 'node', uid: 'node/123' },
				type: 'Point',
				rdfRow: rdfRow
			}
		);
	} );

	describe( '_extractCommonUnchanged', function () {
		function test( choices, expectedRes, expectedChoices ) {
			deepEqual( ED._extractCommonUnchanged( choices ), expectedRes, 'result' );
			deepEqual( choices, expectedChoices, 'choices' );
		}

		it( 'empty', function () { return test( [], false, [] ); } );
		it( 'single', function () { return test( [ {} ], false, [ {} ] ); } );
		it( 'single-empty', function () { return test( [ { unchanged: [] } ], false, [ { unchanged: [] } ] ); } );
		const k1 = { k: 'a', v: 'b' };
		const k2 = { k: 'b', v: 'c' };
		it( 'k1', function () { return test( [ { unchanged: [ k1 ] } ], [ k1 ], [ {} ] ); } );
		it( 'k2', function () { return test( [ { unchanged: [ k1, k2 ] } ], [ k1, k2 ], [ {} ] ); } );
		it( '2-k', function () { return test( [ { unchanged: [ k1 ] }, { unchanged: [ k1, k2 ] } ], [ k1 ], [ {}, { unchanged: [ k2 ] } ] ); } );
		it( '2-k2', function () { return test( [ { unchanged: [ k1, k2 ] }, { unchanged: [ k1, k2 ] } ], [ k1, k2 ], [ {}, {} ] ); } );
		it( '2-k2', function () { return test( [ { unchanged: [ k1 ] }, { unchanged: [ k2 ] } ], false, [ { unchanged: [ k1 ] }, { unchanged: [ k2 ] } ] ); } );
	} );
} );
