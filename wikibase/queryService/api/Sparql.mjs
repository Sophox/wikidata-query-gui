export const Sparql = ( function ( $ ) {
	'use strict';

	const ERROR_CODES = {
		TIMEOUT: 10,
		MALFORMED: 20,
		SERVER: 30,
		UNKNOWN: 100
	};
	const BLAZEGRAPH_ERROR_MAP = {
		'QueryTimeoutException: Query deadline is expired': ERROR_CODES.TIMEOUT,
		'java.util.concurrent.TimeoutException': ERROR_CODES.TIMEOUT,
		'MalformedQueryException: ': ERROR_CODES.MALFORMED
	};
	// source: docs/response-types.md in the wdqs-proxy repository
	const PROXY_ERROR_MAP = {
		'parse_error': ERROR_CODES.MALFORMED,
		'federation_error': ERROR_CODES.MALFORMED,
		'bad_request': ERROR_CODES.MALFORMED,
		'not_found': ERROR_CODES.SERVER,
		'internal_server_error': ERROR_CODES.SERVER,
		'gateway_timeout': ERROR_CODES.TIMEOUT
	};

	const DEFAULT_LANGUAGE = 'en';
	const DEFAULT_DATA_UPDATED_SUBJECT = 'http://www.wikidata.org';

	/**
	 * SPARQL API for the Wikibase query service
	 *
	 * @class wikibase.queryService.api.Sparql
	 * @license GNU GPL v2+
	 *
	 * @author Stanislav Malyshev
	 * @author Jonas Kress
	 * @constructor
	 *
	 * @param {string} serviceUri URI to the SPARQL service endpoint
	 * @param {string} [language]
	 * @param {string} [engine]
	 * @param {string} [dataUpdatedSubject] URI of the subject that carries schema:dateModified
	 * @param {string} [wikiUpdatedSubject] URI of the subject that carries schema:dateModified of the wiki data items
	 */
	function SELF( serviceUri, language, engine, dataUpdatedSubject, wikiUpdatedSubject ) {
		if ( !serviceUri ) {
			throw new Error( 'serviceUri missing' );
		}
		this._serviceUri = serviceUri;
		this._engine = engine;
		this._dataUpdatedSubject = dataUpdatedSubject || DEFAULT_DATA_UPDATED_SUBJECT;
		this._wikiUpdatedSubject = wikiUpdatedSubject || null;
		this._language = language || DEFAULT_LANGUAGE;
	}

	/**
	 * @property {Object}
	 */
	SELF.prototype.ERROR_CODES = ERROR_CODES;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._serviceUri = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._engine = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._dataUpdatedSubject = null;

	/**
	 * @property {string|null}
	 * @private
	 */
	SELF.prototype._wikiUpdatedSubject = null;

	/**
	 * @return {string|null} the subject of the time of the wiki data items, if the config has one
	 */
	SELF.prototype.getWikiUpdatedSubject = function () {
		return this._wikiUpdatedSubject;
	};

	/**
	 * @property {number}
	 * @private
	 */
	SELF.prototype._executionTime = null;

	/**
	 * @private
	 */
	SELF.prototype._request = null;

	/**
	 * @property {Object}
	 * @private
	 */
	SELF.prototype._error = null;

	/**
	 * @property {number}
	 * @private
	 */
	SELF.prototype._resultLength = null;

	/**
	 * @property {Object}
	 * @private
	 */
	SELF.prototype._rawData = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._queryUri = null;

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._language = null;

	/**
	 * @deprecated Temporary feature flag to support both Blazegraph and QLever;
	 *  meant to be removed after migration
	 * @return {boolean}
	 */
	SELF.prototype.isBlazegraphCompatible = function () {
		return this._engine !== 'qlever';
	};

	/**
	 * Submit a query to the API
	 *
	 * @return {jQuery.Promise}
	 */
	SELF.prototype.queryDataUpdatedTime = function ( subject ) {
		// Cache the update time only for a minute
		const deferred = $.Deferred();
		const query = encodeURI( 'prefix schema: <http://schema.org/> '
				+ 'SELECT * WHERE {<' + ( subject || this._dataUpdatedSubject ) + '> schema:dateModified ?y}' );
		const url = this._serviceUri + '?query=' + query + '&nocache='
				+ Math.floor( Date.now() / 60000 );
		const settings = {
			headers: {
				Accept: 'application/sparql-results+json'
			}
		};

		$.ajax( url, settings ).done( function ( data, textStatus, jqXHR ) {
			if ( !data.results.bindings[0] ) {
				deferred.reject();
				return;
			}

			const updateDate = new Date( data.results.bindings[0][data.head.vars[0]].value );
			const dateText = updateDate.toLocaleTimeString( navigator.language, {
				timeZoneName: 'short'
			} ) + ', ' + updateDate.toLocaleDateString( navigator.language, {
				month: 'short',
				day: 'numeric',
				year: 'numeric'
			} );
			const differenceInSeconds = Math.round( ( new Date() - updateDate ) / 1000 );

			deferred.resolve( dateText, differenceInSeconds );
		} ).fail( function () {
			deferred.reject();
		} );

		return deferred;
	};

	/**
	 * Submit a query to the API
	 *
	 * @param {string[]} query
	 * @param {number} [timeout] in millis
	 * @return {jQuery.Promise} query
	 */
	SELF.prototype.query = function ( query, timeout ) {
		const self = this;

		query = this._replaceAutoLanguage( query );
		return this._replaceAutoCoordinates( query ).then( function ( query ) {
			return self._query( query, timeout );
		} );
	};

	/**
	 * @private
	 * @param {string} query
	 * @param {number} [timeout] in millis
	 * @return {jQuery.Promise}
	 */
	SELF.prototype._query = function ( query, timeout ) {
		let data = 'query=' + encodeURIComponent( query );
		if ( timeout ) {
			// QLever rejects the request if the value carries no unit
			data += this.isBlazegraphCompatible() ?
				'&maxQueryTimeMillis=' + timeout :
				'&timeout=' + timeout + 'ms';
		}

		const self = this;
		const deferred = $.Deferred();
		const settings = {
			headers: {
				Accept: 'application/sparql-results+json',
				'Api-User-Agent': 'query-service-ui (' + window.location.protocol + '//' + window.location.host + ')'
			},
			data
		};
		function done( data, textStatus, request ) {
			self._executionTime = Date.now() - self._executionTime;
			self._error = null;

			if ( typeof data.boolean === 'boolean' ) {
				self._resultLength = 1;
			} else {
				self._resultLength = data.results.bindings.length || 0;
			}
			self._rawData = data;

			deferred.resolve( data );
		}
		function fail( request, options, exception ) {
			self._executionTime = null;
			self._rawData = null;
			self._resultLength = null;
			self._generateErrorMessage( request, options, exception );

			deferred.reject();
		}

		this._queryUri = this._serviceUri + '?' + settings.data;

		this._executionTime = Date.now();
		const ajaxRequest = $.ajax( this._serviceUri, settings ).done( done ).fail( function ( request, options, exception ) {
			if ( request.statusText === 'abort' ) { // Aborted by user, do nothing
				return;
			}
			if (
				request.getAllResponseHeaders() === '' || // browser did not send the request
					request.status === 414 || // URI Too Long
					request.status === 431 // Request Header Fields Too Large
			) {
				// query might have been too long for GET, retry with POST
				settings.method = 'POST';
				$.ajax( self._serviceUri, settings ).done( done ).fail( fail );
			} else {
				fail.apply( this, arguments );
			}
		} );
		this._request = ajaxRequest;
		return deferred;
	};

	/**
	 * Parse a response body that may not be JSON.
	 *
	 * @param {string} text
	 * @return {Object|null} null if `text` is not JSON
	 */
	function parseJson( text ) {
		try {
			return JSON.parse( text );
		} catch ( e ) {
			return null;
		}
	}

	/**
	 * Classify a response with no proxy envelope, i.e. from a load balancer.
	 *
	 * @param {number} status
	 * @return {number} one of `ERROR_CODES`
	 */
	function fallbackErrorCode( status ) {
		if ( status === 504 ) {
			return ERROR_CODES.TIMEOUT;
		}

		return status >= 400 ? ERROR_CODES.SERVER : ERROR_CODES.UNKNOWN;
	}

	/**
	 * Show where the error is, in the rewritten query the proxy sent to QLever.
	 *
	 * The position does not match the editor,
	 * so print the line from the rewritten query and mark the token under it.
	 * Never word it `line N, column M` or `line N:`:
	 * `Editor.highlightError()` matches both and would mark the wrong character.
	 *
	 * @param {string} query the rewritten query
	 * @param {Object|null} metadata QLever error position
	 * @return {string} debug output suffix
	 */
	function formatQleverErrorLocation( query, metadata ) {
		if ( !metadata || typeof metadata.line !== 'number' ) {
			return '';
		}

		// metadata only comes with a complete query echo, so the line is normally there
		const line = query.split( '\n' )[ metadata.line - 1 ];
		if ( line === undefined ) {
			return '';
		}

		const column = metadata.positionInLine;
		const width = Math.max( 1, Math.min(
			metadata.stopIndex - metadata.startIndex + 1,
			line.length - column
		) );

		return '\n\nat ' + metadata.line + ':' + ( column + 1 ) + ' of the rewritten query:\n\n' +
			line + '\n' + ' '.repeat( column ) + '^'.repeat( width );
	}

	/**
	 * Show the rewritten query the proxy sent to QLever.
	 * It is never what the user typed.
	 * A one line query is skipped, because the location block already shows it.
	 *
	 * @param {string} query the rewritten query
	 * @return {string} debug output suffix
	 */
	function formatRewrittenQuery( query ) {
		if ( !query.includes( '\n' ) ) {
			return '';
		}

		return '\n\nrewritten query:\n\n' + query;
	}

	/**
	 * Get the token the error points at, and which of its repeats failed.
	 *
	 * QLever reports one error only,
	 * so `index` is the occurrence that failed
	 * and `count` is how many the rewritten query holds.
	 * `Editor.highlightErrorToken()` needs both,
	 * because it can only match the token as plain text.
	 *
	 * @param {string} query the rewritten query
	 * @param {Object|null} metadata QLever error position
	 * @return {Object|null} `{ text, index, count }`
	 */
	function qleverErrorToken( query, metadata ) {
		if ( !metadata || metadata.stopIndex < metadata.startIndex ) {
			return null;
		}

		const text = query.substring( metadata.startIndex, metadata.stopIndex + 1 );
		// a range outside the query gives an empty token, which matches everywhere
		if ( !text ) {
			return null;
		}

		let index = 0;
		let count = 0;
		for ( let at = query.indexOf( text ); at !== -1; at = query.indexOf( text, at + 1 ) ) {
			if ( at < metadata.startIndex ) {
				index++;
			}
			count++;
		}

		return { text, index, count };
	}

	/**
	 * Unwrap a QLever error the proxy relayed as a JSON blob inside its own `message`.
	 * TODO: remove once the proxy sends relayed backend errors in its own envelope T433841
	 *
	 * @param {string} message
	 * @return {Object} `{ message, debug, token }`
	 */
	function unwrapQleverError( message ) {
		const response = message ? parseJson( message ) : null;
		if ( !response || typeof response.exception !== 'string' ) {
			return { message: message || null, debug: message || null, token: null };
		}

		// without the query echo there is nothing to point at
		if ( typeof response.query !== 'string' ) {
			return { message: response.exception, debug: response.exception, token: null };
		}

		return {
			message: response.exception,
			debug: response.exception +
				formatQleverErrorLocation( response.query, response.metadata ) +
				formatRewrittenQuery( response.query ),
			token: qleverErrorToken( response.query, response.metadata )
		};
	}

	/**
	 * Extract the error from a wdqs-proxy `{ errorType, message, details }` response.
	 *
	 * @param {jQuery.jqXHR} request
	 * @return {Object} `{ code, message, debug, token }`
	 */
	function parseQleverError( request ) {
		const body = request.responseText || '';
		// jQuery converts failed responses too, so reuse its parse
		const response = request.responseJSON || parseJson( body );

		if ( response && typeof response.errorType === 'string' ) {
			const { message, debug, token } = unwrapQleverError( response.message );
			return {
				code: PROXY_ERROR_MAP[ response.errorType ] || ERROR_CODES.UNKNOWN,
				message,
				debug,
				token
			};
		}

		// the proxy may also pass QLever's own error body through: `{ exception, query, metadata }`
		if ( response && typeof response.exception === 'string' ) {
			const { message, debug, token } = unwrapQleverError( body );
			let code = fallbackErrorCode( request.status );
			if ( request.status === 400 ) {
				code = ERROR_CODES.MALFORMED;
			} else if ( request.status === 429 ) {
				// QLever answers a timeout with 429
				code = ERROR_CODES.TIMEOUT;
			}
			return { code, message, debug, token };
		}

		// for errors the proxy does not map, it falls back to the Quarkus body
		// `{ details, stack }`, where `details` is an error id, the key to the proxy log
		// TODO: remove once the proxy always sends its own envelope T433841
		const errorId = response && typeof response.details === 'string' ?
			response.details :
			null;

		return {
			code: fallbackErrorCode( request.status ),
			message: errorId,
			debug: body,
			token: null
		};
	}

	/**
	 * Extract the error from a Blazegraph response, which embeds a Java stack trace.
	 *
	 * @param {jQuery.jqXHR} request
	 * @param {string|Error} exception
	 * @return {Object} `{ code, message, debug }`
	 */
	function parseBlazegraphError( request, exception ) {
		const error = {
			code: ERROR_CODES.UNKNOWN,
			message: null,
			debug: request.responseText
		};

		if ( exception ) {
			error.code = ERROR_CODES.SERVER;
			error.message = exception.message;
		}

		try { // extract error from server response
			const errorToMatch = error.debug.substring(
				error.debug.indexOf( 'java.util.concurrent.ExecutionException:' )
			);

			for ( const errorKey in BLAZEGRAPH_ERROR_MAP ) {
				if ( errorToMatch.includes( errorKey ) ) {
					error.code = BLAZEGRAPH_ERROR_MAP[ errorKey ];
					error.message = null;
				}
			}

			if ( error.code === ERROR_CODES.UNKNOWN || error.code === ERROR_CODES.MALFORMED ) {
				error.message = error.debug
					.match(
						/(java\.util\.concurrent\.ExecutionException\:)+(.*)(Exception\:)+(.*)/ )
					.pop().trim();
			}
		} catch ( e ) {
		}

		return error;
	}

	/**
	 * Classify a failed request and store the result, to be read via `getError()`.
	 *
	 * @private
	 * @param {jQuery.jqXHR} request
	 * @param {string} options
	 * @param {string|Error} exception
	 */
	SELF.prototype._generateErrorMessage = function ( request, options, exception ) {
		if ( request.status === 0 ) {
			// no response arrived, so there is no engine-specific body
			this._error = {
				code: ERROR_CODES.SERVER,
				message: ( exception && exception.message ) || null,
				debug: request.responseText,
				token: null
			};
			return;
		}

		this._error = this.isBlazegraphCompatible() ?
			parseBlazegraphError( request, exception ) :
			parseQleverError( request );
	};

	/**
	 * Get execution time in seconds of the submitted query
	 *
	 * @return {number}
	 */
	SELF.prototype.getExecutionTime = function () {
		return this._executionTime;
	};

	SELF.prototype.getRequest = function () {
		return this._request;
	};

	/**
	 * Get error of the submitted query if it has failed
	 *
	 * @return {Object}
	 */
	SELF.prototype.getError = function () {
		return this._error;
	};

	/**
	 * Get result length of the submitted query if it has failed
	 *
	 * @return {number}
	 */
	SELF.prototype.getResultLength = function () {
		return this._resultLength;
	};

	/**
	 * Get query URI
	 *
	 * @return {string}
	 */
	SELF.prototype.getQueryUri = function () {
		return this._queryUri;
	};

	/**
	 * Process SPARQL query result.
	 *
	 * @param {Object} data
	 * @param {Function} rowHandler
	 * @param {*} context
	 * @private
	 * @return {*} The provided context, modified by the rowHandler.
	 */
	SELF.prototype._processData = function ( data, rowHandler, context ) {
		const results = data.results.bindings.length;
		for ( let i = 0; i < results; i++ ) {
			const rowBindings = {};
			for ( let j = 0; j < data.head.vars.length; j++ ) {
				if ( data.head.vars[j] in data.results.bindings[i] ) {
					rowBindings[data.head.vars[j]] = data.results.bindings[i][data.head.vars[j]];
				} else {
					rowBindings[data.head.vars[j]] = undefined;
				}
			}
			context = rowHandler( rowBindings, context );
		}
		return context;
	};

	/**
	 * Encode string as CSV.
	 *
	 * @param {string} string
	 * @return {string}
	 */
	SELF.prototype._encodeCsv = function ( string ) {
		let result = string.replace( /"/g, '""' );
		if ( /[",\n]/.test( result ) ) {
			result = '"' + result + '"';
		}
		return result;
	};

	/**
	 * Get the raw result
	 *
	 * @return {Object} result
	 */
	SELF.prototype.getResultRawData = function () {
		return this._rawData;
	};

	/**
	 * Get the result of the submitted query as CSV
	 *
	 * @return {string} csv
	 */
	SELF.prototype.getResultAsCsv = function () {
		const self = this;
		const data = self._rawData;
		let output = data.head.vars.map( this._encodeCsv ).join( ',' ) + '\n';

		output = this._processData( data, function ( row, out ) {
			let rowOut = '';
			let first = true;
			let rowCSV;
			for ( const rowVar in row ) {
				if ( row[rowVar] === undefined ) {
					rowCSV = '';
				} else {
					rowCSV = self._encodeCsv( row[rowVar].value );
				}
				if ( !first ) {
					rowOut += ',';
				} else {
					first = false;
				}
				rowOut += rowCSV;
			}
			rowOut += '\n';
			return out + rowOut;
		}, output );
		return output;
	};

	/**
	 * Get the result of the submitted query as HTML
	 *
	 * @return {string}
	 */
	SELF.prototype.getResultHTML = function () {
		const data = this._rawData;
		const $result = $( '<html>' );
		const $head = $( '<head>' ).append( $( '<meta>' ).attr( 'charset', 'utf-8' ) );
		$result.append( $head );
		const heading = [];
		const $table = $( '<table>' );
		const $thead = $( '<thead>' );
		let $tr = $( '<tr>' );
		data.head.vars.forEach( function ( head ) {
			$tr.append( '<th>' + head + '</th>' );
			heading.push( head );
		} );
		$thead.append( $tr );
		$table.append( $thead );
		const $tbody = $( '<tbody>' );
		data.results.bindings.forEach( function ( result ) {
			$tr = $( '<tr>' );
			for ( const head in heading ) {
				if ( result[heading[head]] ) {
					const value = result[heading[head]].value.replace( /&/g, '&amp;' )
						.replace( />/g, '&gt;' )
						.replace( /</g, '&lt;' );
					$tr.append( '<td>' + value + '</td>' );
				} else {
					$tr.append( '<td></td>' );
				}
			}
			$tbody.append( $tr );
		} );
		$table.append( $tbody );
		const $body = $( '<body>' ).append( $table );
		$result.append( $body );
		return $result.prop( 'outerHTML' );
	};

	/**
	 * Get the result of the submitted query as JSON
	 *
	 * @return {string}
	 */
	SELF.prototype.getResultAsJson = function () {
		let output = [];
		const data = this._rawData;

		output = this._processData( data, function ( row, out ) {
			const extractRow = {};
			for ( const rowVar in row ) {
				extractRow[rowVar] = ( row[rowVar] || {} ).value;
			}
			out.push( extractRow );
			return out;
		}, output );
		return JSON.stringify( output );
	};

	/**
	 * Get the result of the submitted query as raw JSON
	 *
	 * @return {string}
	 */
	SELF.prototype.getResultAsAllJson = function () {
		return JSON.stringify( this._rawData );
	};

	/**
	 * Render value as per http://www.w3.org/TR/sparql11-results-csv-tsv/#tsv
	 *
	 * @param {Object} binding
	 * @return {string}
	 */
	SELF.prototype._renderValueTSV = function ( binding ) {
		const value = binding.value.replace( /\t/g, '' );
		switch ( binding.type ) {
			case 'uri':
				return '<' + value + '>';
			case 'bnode':
				return '_:' + value;
			case 'literal':
				const lvalue = JSON.stringify( value );
				if ( binding['xml:lang'] ) {
					return lvalue + '@' + binding['xml:lang'];
				}
				if ( binding.datatype ) {
					if ( binding.datatype === 'http://www.w3.org/2001/XMLSchema#integer' ||
						binding.datatype === 'http://www.w3.org/2001/XMLSchema#decimal' ||
						binding.datatype === 'http://www.w3.org/2001/XMLSchema#double' ) {
						return value;
					}
					return lvalue + '^^<' + binding.datatype + '>';
				}
				return lvalue;
		}
		return value;
	};

	/**
	 * Get the result of the submitted query as SPARQL TSV
	 *
	 * @return {string}
	 */
	SELF.prototype.getSparqlTsv = function () {
		const self = this;
		const data = this._rawData;
		let output = data.head.vars
			.map( ( vname ) => '?' + vname )
			.join( '\t' ) + '\n';

		output = this._processData( data, function ( row, out ) {
			let rowOut = '';
			let first = true;
			let rowTSV;
			for ( const rowVar in row ) {
				if ( row[rowVar] === undefined ) {
					rowTSV = '';
				} else {
					rowTSV = self._renderValueTSV( row[rowVar] );
				}
				if ( !first ) {
					rowOut += '\t';
				} else {
					first = false;
				}
				rowOut += rowTSV;
			}
			rowOut += '\n';
			return out + rowOut;
		}, output );
		return output;
	};

	/**
	 * Get the result of the submitted query as simplified TSV
	 *
	 * @return {string}
	 */
	SELF.prototype.getSimpleTsv = function () {
		const data = this._rawData;
		let output = data.head.vars.join( '\t' ) + '\n';

		output = this._processData( data, function ( row, out ) {
			let rowOut = '';
			let first = true;
			let rowTSV;
			for ( const rowVar in row ) {
				if ( row[rowVar] === undefined ) {
					rowTSV = '';
				} else {
					rowTSV = row[rowVar].value.replace( /\t/g, '' );
				}
				if ( !first ) {
					rowOut += '\t';
				} else {
					first = false;
				}
				rowOut += rowTSV;
			}
			rowOut += '\n';
			return out + rowOut;
		}, output );
		return output;
	};

	/**
	 * Get the result of the submitted query as GeoJSON
	 *
	 * @return {Object}
	 */
	SELF.prototype.getResultAsGeoJson = function () {
		let output = [];
		const data = this._rawData;

		const self = this;
		output = this._processData( data, function ( row, out ) {
			// add a new row but missing geometry.coordinates
			const newRow = { type: 'Feature', geometry: { type: 'Point' }, properties: {} };
			for ( const rowVar in row ) {
				if ( !row[rowVar] ) {
					continue;
				}
				const binding = row[rowVar];
				if ( binding.type === 'literal' && binding.datatype === 'http://www.opengis.net/ont/geosparql#wktLiteral' ) {
					const value = self._extractCoordinatesFromWKTLiteral( binding.value );
					if ( value.valid === true ) {
						newRow.geometry.coordinates = [ value.lon, value.lat ];
					}
				} else {
					newRow.properties[rowVar] = binding.value;
				}
			}
			// check if we have geometry.coordinates, if we do, it's a valid row
			if ( newRow.geometry.coordinates ) {
				out.push( newRow );
			}
			return out;
		}, output );
		return JSON.stringify( { type: 'FeatureCollection', features: output } );
	};

	/**
	 * Get the result of the submitted query as GPX
	 *
	 * @return {Object}
	 */
	SELF.prototype.getResultAsGPX = function () {
		let output = [];
		const data = this._rawData;

		const self = this;
		output = this._processData( data, function ( row, out ) {
			// add a new row but missing geometry.coordinates
			let rowExport = '<wpt ';
			let properties = '';
			let hasCoordinates = false;
			let nameTag = '';
			for ( const rowVar in row ) {
				if ( !row[rowVar] ) {
					continue;
				}
				const binding = row[rowVar];
				if ( binding.type === 'literal' && binding.datatype === 'http://www.opengis.net/ont/geosparql#wktLiteral' && !hasCoordinates ) {
					const value = self._extractCoordinatesFromWKTLiteral( binding.value );
					if ( value.valid === true ) {
						rowExport += 'lon="' + value.lon + '" lat="' + value.lat + '">';
						hasCoordinates = true;
					}
				} else {
					const contentValue = self._escapeValuesForXML( binding.value );
					if ( nameTag === '' ) {
						nameTag = '<name>' + contentValue + '</name>';
					}
					const rowVarEscaped = self._escapeValuesForXML( rowVar );
					properties += '<rdf:Property rdf:about="' + rowVarEscaped + '"><rdf:value>' + contentValue + '</rdf:value></rdf:Property>';
				}
			}
			if ( nameTag !== '' ) {
				rowExport += nameTag;
			}
			if ( properties !== '' ) {
				rowExport += '<extensions>' + properties + '</extensions>';
			}
			rowExport += '</wpt>';
			// check if we have geometry.coordinates, if we do, it's a valid row
			if ( hasCoordinates ) {
				out.push( rowExport );
			}
			return out;
		}, output );
		return '<?xml version="1.0" encoding="UTF-8"?>'
			+ '<gpx version="1.1" creator="Wikibase Query Service" xmlns="http://www.topografix.com/GPX/1/1" xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
			+ '<metadata><name>Wikibase Query Service Export</name></metadata>'
			+ output.join( '' )
			+ '</gpx>';
	};

	/**
	 * Get the result of the submitted query as KML
	 *
	 * @return {Object}
	 */
	SELF.prototype.getResultAsKML = function () {
		let output = [];
		const data = this._rawData;

		const self = this;
		output = this._processData( data, function ( row, out ) {
			// add a new row but missing geometry.coordinates
			let placemark = '<Placemark>';
			let description = '';
			let nameTag = '';
			let hasCoordinates = false;
			for ( const rowVar in row ) {
				if ( !row[rowVar] ) {
					continue;
				}
				const binding = row[rowVar];
				if ( binding.type === 'literal' && binding.datatype === 'http://www.opengis.net/ont/geosparql#wktLiteral' && !hasCoordinates ) {
					// extract coordinates from WKT literal
					const value = self._extractCoordinatesFromWKTLiteral( binding.value );
					if ( value.valid === true ) {
						placemark += '<Point><coordinates>' + value.lon + ',' + value.lat + '</coordinates></Point>';
						hasCoordinates = true;
					}
				} else {
					const contentValue = self._escapeValuesForXML( binding.value );
					if ( nameTag === '' ) {
						nameTag = '<name>' + contentValue + '</name>';
					}
					const rowVarEscaped = self._escapeValuesForXML( rowVar );
					description += '<html:dt>' + rowVarEscaped + '</html:dt><html:dd>' + contentValue + '</html:dd>';
				}
			}
			if ( nameTag !== '' ) {
				placemark += nameTag;
			}
			if ( description !== '' ) {
				placemark += '<description><html:dl>' + description + '</html:dl></description>';
			}
			placemark += '</Placemark>';
			// check if we have geometry.coordinates, if we do, it's a valid row
			if ( hasCoordinates ) {
				out.push( placemark );
			}
			return out;
		}, output );
		return '<?xml version="1.0" encoding="UTF-8"?>'
			+ '<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:html="http://www.w3.org/1999/xhtml"><Document>'
			+ output.join( '' )
			+ '</Document></kml>';
	};

	/**
	 * Escape values for XML output
	 *
	 * @private
	 */
	SELF.prototype._escapeValuesForXML = function ( value ) {
		return value.replace( /&/g, '&amp;' )
			.replace( />/g, '&gt;' )
			.replace( /</g, '&lt;' )
			.replace( /"/g, '&quot;' )
			.replace( /'/g, '&#39;' );
	};

	/**
	 * Extract coordinates from WKT literal
	 *
	 * @private
	 */
	SELF.prototype._extractCoordinatesFromWKTLiteral = function ( value ) {
		const match = value.match( /Point\(([^)]+)\)/ );
		if ( match && match[1] ) {
			const coords = match[1].split( ' ' );
			if ( coords.length === 2 ) {
				const lon = parseFloat( coords[0] );
				const lat = parseFloat( coords[1] );
				if ( !isNaN( lon ) && !isNaN( lat ) ) {
					return { valid: true, lat, lon };
				}
			}
		}
		return { valid: false };
	};

	/**
	 * @private
	 */
	SELF.prototype._replaceAutoLanguage = function ( query ) {
		return query.replace( /\[AUTO_LANGUAGE\]/g, this._language );
	};

	/**
	 * @private
	 */
	SELF.prototype._replaceAutoCoordinates = function ( query ) {
		const $deferred = $.Deferred();

		if ( !navigator || !navigator.geolocation ||
			!query.match( /\"\[AUTO_COORDINATES\]\"/g ) ) {
			return $deferred.resolve( query ).promise();
		}

		navigator.geolocation.getCurrentPosition( function ( position ) {
			const point = '"Point(' + position.coords.longitude + ' ' + position.coords.latitude + ')"^^geo:wktLiteral';
			query = query.replace( /\"\[AUTO_COORDINATES\]\"/g, point );
			$deferred.resolve( query );
		}, function () { // error
			const point = '"Point(13.381138 52.498243)"^^geo:wktLiteral';
			query = query.replace( /\"\[AUTO_COORDINATES\]\"/g, point );
			$deferred.resolve( query );
		}, {
			timeout: 10000,
			maximumAge: 10000
		} );

		return $deferred.promise();
	};

	/**
	 * Set the default language
	 *
	 * @param {string} language of search string default:en
	 */
	SELF.prototype.setLanguage = function ( language ) {
		this._language = language;
	};

	return SELF;

}( jQuery ) );
