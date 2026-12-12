import { Sparql } from '../../../queryService/api/Sparql.mjs';

( function ( $, QUnit, sinon ) {
	'use strict';

	const ERROR_CODES = Sparql.prototype.ERROR_CODES;

	// minimal jqXHR stand-in
	// jQuery parses a failed response too, so mirror responseJSON
	const fakeRequest = ( status, responseText ) => {
		const request = { status, responseText };
		try {
			request.responseJSON = JSON.parse( responseText );
		} catch ( e ) {
		}
		return request;
	};

	const parseError = ( engine, request, exception ) => {
		const sparqlApi = new Sparql( '/', null, engine );
		sparqlApi._generateErrorMessage( request, 'error', exception );
		return sparqlApi.getError();
	};

	const qleverRequest = ( status, envelope ) => fakeRequest( status, JSON.stringify( envelope ) );

	const queryUriFor = ( engine, timeout ) => {
		const sparqlApi = new Sparql( 'https://example.com/sparql', null, engine );
		sparqlApi._query( 'ASK {}', timeout );
		return sparqlApi.getQueryUri();
	};

	QUnit.module( 'wikibase.queryService.api.Sparql', ( hooks ) => {
		hooks.beforeEach( () => {
			sinon.replace( $, 'ajax', sinon.fake( () => $.Deferred() ) );
		} );

		hooks.afterEach( () => {
			sinon.restore();
		} );

		QUnit.test( 'engine configuration and isBlazegraphCompatible getter', ( assert ) => {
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

		QUnit.module( 'query timeout' );

		QUnit.test( 'Blazegraph is capped with maxQueryTimeMillis', ( assert ) => {
			assert.strictEqual(
				queryUriFor( 'blazegraph', 4000 ),
				'https://example.com/sparql?query=ASK%20%7B%7D&maxQueryTimeMillis=4000'
			);
		} );

		QUnit.test( 'QLever is capped with a timeout duration', ( assert ) => {
			assert.strictEqual(
				queryUriFor( 'qlever', 4000 ),
				'https://example.com/sparql?query=ASK%20%7B%7D&timeout=4000ms'
			);
		} );

		QUnit.test( 'no timeout parameter is sent when none is requested', ( assert ) => {
			for ( const engine of [ 'blazegraph', 'qlever' ] ) {
				assert.strictEqual(
					queryUriFor( engine ),
					'https://example.com/sparql?query=ASK%20%7B%7D',
					engine
				);
			}
		} );

		// regression guards: Blazegraph must keep working during the migration
		QUnit.module( 'Blazegraph error handling' );

		QUnit.test( 'classifies a timeout', ( assert ) => {
			const body = 'java.util.concurrent.ExecutionException: ' +
				'java.util.concurrent.ExecutionException: ' +
				'org.openrdf.query.QueryEvaluationException: ' +
				'java.util.concurrent.ExecutionException: ' +
				'com.bigdata.bop.engine.QueryTimeoutException: Query deadline is expired.';
			const error = parseError( 'blazegraph', fakeRequest( 500, body ), 'error' );

			assert.strictEqual( error.code, ERROR_CODES.TIMEOUT );
			assert.strictEqual( error.message, null );
			assert.strictEqual( error.debug, body );
		} );

		QUnit.test( 'classifies a malformed query and extracts the message', ( assert ) => {
			const body = 'java.util.concurrent.ExecutionException: ' +
				'org.openrdf.query.MalformedQueryException: ' +
				'Encountered " "}" "} "" at line 1, column 35.';
			const error = parseError( 'blazegraph', fakeRequest( 500, body ), 'error' );

			assert.strictEqual( error.code, ERROR_CODES.MALFORMED );
			assert.strictEqual( error.message, 'Encountered " "}" "} "" at line 1, column 35.' );
		} );

		// shapes from docs/response-types.md in wdqs-proxy
		QUnit.module( 'QLever error handling' );

		QUnit.test( 'classifies every errorType in the catalog', ( assert ) => {
			// QLever's 429 reaches us as the proxy's 504
			const testCases = [
				[ 400, 'parse_error', ERROR_CODES.MALFORMED ],
				[ 400, 'federation_error', ERROR_CODES.MALFORMED ],
				[ 400, 'bad_request', ERROR_CODES.MALFORMED ],
				[ 404, 'not_found', ERROR_CODES.SERVER ],
				[ 500, 'internal_server_error', ERROR_CODES.SERVER ],
				[ 504, 'gateway_timeout', ERROR_CODES.TIMEOUT ],
				[ 418, 'something_new', ERROR_CODES.UNKNOWN ]
			];
			for ( const [ status, errorType, code ] of testCases ) {
				const error = parseError( 'qlever', qleverRequest( status, { errorType, message: 'Boom' } ) );

				assert.strictEqual( error.code, code, errorType );
				assert.strictEqual( error.message, 'Boom', errorType );
			}
		} );

		QUnit.test( 'passes a parse error through untouched', ( assert ) => {
			// its position counts the prefixes the proxy prepends, so it does not match
			// the editor; passed through on purpose, because a correction here would go
			// stale silently the day the proxy fixes it
			const message = 'Query parse error encountered at line 3, column 12.';
			const error = parseError( 'qlever', qleverRequest( 400, {
				errorType: 'parse_error',
				message,
				details: { line: 3, column: 12 }
			} ) );

			assert.strictEqual( error.code, ERROR_CODES.MALFORMED );
			assert.strictEqual( error.message, message );
			assert.strictEqual( error.debug, message );
		} );

		QUnit.test( 'unwraps QLever\'s own error body, as Sophox\'s proxy passes it through', ( assert ) => {
			const exception = 'Invalid SPARQL query: Prefix foo was not registered using a PREFIX declaration';
			const query = 'SELECT ?x WHERE {\n  ?x foo:bar ?y\n}';
			const body = {
				exception,
				metadata: { line: 2, positionInLine: 5, startIndex: 23, stopIndex: 29 },
				query,
				status: 'ERROR'
			};

			const malformed = parseError( 'qlever', qleverRequest( 400, body ) );
			assert.strictEqual( malformed.code, ERROR_CODES.MALFORMED );
			assert.strictEqual( malformed.message, exception );
			assert.deepEqual( malformed.token, { text: 'foo:bar', index: 0, count: 1 } );
			assert.ok( malformed.debug.includes( query ) );

			const timeout = parseError( 'qlever', qleverRequest( 429, { exception: 'Query timed out', status: 'ERROR' } ) );
			assert.strictEqual( timeout.code, ERROR_CODES.TIMEOUT );
			assert.strictEqual( timeout.message, 'Query timed out' );

			const server = parseError( 'qlever', qleverRequest( 500, { exception: 'Boom' } ) );
			assert.strictEqual( server.code, ERROR_CODES.SERVER );
		} );

		QUnit.test( 'unwraps a backend error relayed inside the proxy message', ( assert ) => {
			const backendMessage = 'Invalid SPARQL query: Prefix foo was not registered using a PREFIX declaration';
			// Jena re-serialises the query, so what QLever parsed is never what the user typed.
			const rewritten = 'SELECT ?x WHERE {\n  ?x foo:bar ?y\n}';
			const error = parseError( 'qlever', qleverRequest( 400, {
				errorType: 'bad_request',
				message: JSON.stringify( {
					exception: backendMessage,
					metadata: { line: 2, positionInLine: 5, startIndex: 23, stopIndex: 29 },
					query: rewritten,
					status: 'ERROR'
				} )
			} ) );

			assert.strictEqual( error.code, ERROR_CODES.MALFORMED );
			assert.strictEqual( error.message, backendMessage, 'shows the sentence, not the JSON blob' );
			assert.strictEqual(
				error.debug,
				backendMessage +
					'\n\nat 2:6 of the rewritten query:\n\n' +
					'  ?x foo:bar ?y\n' +
					'     ^^^^^^^' +
					'\n\nrewritten query:\n\n' + rewritten
			);
			// The two regexes Editor.highlightError() uses. A match there would mark a
			// position that belongs to the rewritten query, not to the editor text.
			assert.false( /line ([0-9]*):/i.test( error.debug ), 'not worded `line N:`' );
			assert.false(
				/line (\d+), column (\d+)/.test( error.debug ), 'not worded `line N, column M`'
			);
			assert.deepEqual(
				error.token,
				{ text: 'foo:bar', index: 0, count: 1 },
				'the editor marks this, not a position'
			);
		} );

		// QLever reports one error only, so the editor is told which repeat it was.
		const repeatedToken = ( startIndex, stopIndex ) => parseError( 'qlever', qleverRequest( 400, {
			errorType: 'bad_request',
			message: JSON.stringify( {
				exception: 'Invalid SPARQL query',
				metadata: { line: 2, positionInLine: 5, startIndex, stopIndex },
				query: 'SELECT ?x WHERE {\n  ?x foo:bar ?y .\n  ?z foo:bar ?w\n}',
				status: 'ERROR'
			} )
		} ) ).token;

		QUnit.test( 'counts which repeat of a token failed', ( assert ) => {
			assert.deepEqual(
				repeatedToken( 23, 29 ), { text: 'foo:bar', index: 0, count: 2 }, 'first'
			);
			assert.deepEqual(
				repeatedToken( 41, 47 ), { text: 'foo:bar', index: 1, count: 2 }, 'second'
			);
		} );

		QUnit.test( 'offers no token for a proxy parse error', ( assert ) => {
			// A parse error carries no relayed body, so there is nothing to mark.
			const error = parseError( 'qlever', qleverRequest( 400, {
				errorType: 'parse_error',
				message: 'Query parse error encountered at line 15, column 3.',
				details: { line: 15, column: 3 }
			} ) );

			assert.strictEqual( error.token, null );
		} );

		// No envelope: the response came from in front of the proxy.
		QUnit.module( 'infrastructure responses' );

		QUnit.test( 'falls back to the status code and keeps the body as debug output', ( assert ) => {
			// None of these is a usable message, but all stay available as debug output.
			const testCases = [
				[ 'plain text', 503, 'no healthy upstream' ],
				[ 'an HTML page', 502, '<!DOCTYPE html><title>502</title>' ],
				[ 'a body that is not the expected JSON', 500, 'not json' ]
			];
			for ( const [ name, status, body ] of testCases ) {
				const error = parseError( 'qlever', fakeRequest( status, body ) );

				assert.strictEqual( error.code, ERROR_CODES.SERVER, name );
				assert.strictEqual( error.message, null, name );
				assert.strictEqual( error.debug, body, name );
			}
		} );

		QUnit.test( 'reads a gateway timeout from the status alone', ( assert ) => {
			const error = parseError( 'qlever', fakeRequest( 504, '<html>timeout</html>' ) );

			assert.strictEqual( error.code, ERROR_CODES.TIMEOUT );
		} );

		QUnit.test( 'surfaces the error id of an exception the proxy did not map', ( assert ) => {
			const body = JSON.stringify( {
				details: 'Error id 67c1ee67-021b-4e66-95b1-7a2d632ae2c9-3',
				stack: ''
			} );
			const error = parseError( 'qlever', fakeRequest( 500, body ) );

			assert.strictEqual( error.code, ERROR_CODES.SERVER );
			assert.strictEqual(
				error.message,
				'Error id 67c1ee67-021b-4e66-95b1-7a2d632ae2c9-3',
				'the id is the key to the proxy log'
			);
			assert.strictEqual( error.debug, body );
		} );

		QUnit.module( 'transport failures' );

		QUnit.test( 'a request that never reached the server is engine independent', ( assert ) => {
			for ( const engine of [ 'blazegraph', 'qlever' ] ) {
				const error = parseError( engine, fakeRequest( 0, '' ), new Error( 'Network error' ) );

				assert.strictEqual( error.code, ERROR_CODES.SERVER, engine );
				assert.strictEqual( error.message, 'Network error', engine );
			}
		} );
	} );

}( jQuery, QUnit, sinon ) );
