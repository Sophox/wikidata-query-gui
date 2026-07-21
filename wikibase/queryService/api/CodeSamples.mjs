export const CodeSamples = ( function ( $ ) {
	'use strict';

	/**
	 * CodeSamples API for the Wikibase query service
	 *
	 * @class wikibase.queryService.api.CodeSamples
	 * @license GNU GPL v2+
	 *
	 * @author Lucas Werkmeister
	 * @author Jonas Kress
	 * @constructor
	 * @param {string} endpoint URI to the SPARQL service endpoint
	 * @param {string} root Relative path to the root directory
	 * @param {string} index Relative link to the index.html file
	 */
	function SELF( endpoint, root, index ) {
		const self = this;
		if ( endpoint.startsWith( '/' ) ) {
			let origin;
			if ( window.location.origin ) {
				origin = window.location.origin;
			} else {
				origin = window.location.protocol + '//' + window.location.host;
			}
			endpoint = origin + endpoint;
		}
		this._endpoint = endpoint;
		this._languages = {
			URL: {
				code: function ( query ) {
					return endpoint + '?query=' + encodeURIComponent( query );
				}
			},
			HTML: {
				code: function ( query ) {
					return '<iframe style="width: 80vw; height: 50vh; border: none;" ' +
						'src="' + root + 'embed.html#' +
						encodeURIComponent( query ) + '" ' +
						'referrerpolicy="origin" ' +
						'sandbox="allow-scripts allow-same-origin allow-popups"></iframe>';
				},
				mimetype: 'text/html'
			},
			Wikilink: {
				code: function ( query ) {
					return '[' + index + '#' + encodeURIComponent( query ) + ' Query]';
				}
			},
			PHP: {
				escape: function ( query ) {
					// try nowdoc first
					const identifiers = [ 'SPARQL', 'QUERY', 'EOF' ];
					for ( const index in identifiers ) {
						const identifier = identifiers[ index ];
						if ( !( new RegExp( '^' + identifier + '$', 'm' ).test( query ) ) ) {
							return '<<< \'' + identifier + '\'\n'
								+ query + '\n'
								+ identifier;
						}
					}

					// fall back to double quoted
					const escapedQuery = query
						.replace( /\\/g, '\\\\' )
						.replace( /"/g, '\\"' )
						.replace( /\$/g, '\\$' )
						.replace( /\n/g, '\\n' );
					return '"' + escapedQuery + '"';
				}
			},
			'JavaScript (jQuery)': {
				escape: function ( query ) {
					let code = '';
					const lines = query.split( '\n' );
					let index;
					for ( index in lines ) {
						const line = lines[ index ];
						const escapedLine = line
							.replace( /\\/g, '\\\\' )
							.replace( /"/g, '\\"' );
						if ( index > 0 ) {
							code += '\\n" +\n        ';
						}
						code += '"' + escapedLine;
					}
					if ( index >= 0 ) {
						code += '"';
					}
					return code;
				},
				mimetype: 'application/javascript'
			},
			'JavaScript (modern)': {
				escape: function ( query ) {
					const escapedQuery = query
						.replace( /\\/g, '\\\\' )
						.replace( /`/g, '\\`' )
						.replace( /\$/g, '\\$' );
					return '`' + escapedQuery + '`';
				},
				mimetype: 'application/javascript'
			},
			Java: {
				escape: function ( query ) {
					let code = '';
					const lines = query.split( '\n' );
					let index;
					for ( index in lines ) {
						const line = lines[ index ];
						const escapedLine = line
							.replace( /\\/g, '\\\\' )
							.replace( /"/g, '\\"' );
						if ( index > 0 ) {
							code += '\\n" +\n                ';
						}
						code += '"' + escapedLine;
					}
					if ( index >= 0 ) {
						code += '"';
					}
					return code;
				}
			},
			Perl: {
				escape: function ( query ) {
					const escapedQuery = query.replace( /#.*\n/g, '' );
					return '<<\'_SPARQL_QUERY_\';\n' + escapedQuery + '\n_SPARQL_QUERY_';
				}
			},
			Python: {
				escape: function ( query ) {
					const escapedQuery = query
						.replace( /\\/g, '\\\\' )
						.replace( /"""/g, '""\\"' );
					return '"""' + escapedQuery + '"""';
				}
			},
			'Python (Pywikibot)': {
				escape: function ( query ) {
					return self._languages.Python.escape( query );
				}
			},
			Ruby: {
				escape: function ( query ) {
					// try heredoc first
					const identifiers = [ 'SPARQL', 'QUERY', 'EOF' ];
					for ( const index in identifiers ) {
						const identifier = identifiers[ index ];
						if ( !( new RegExp( '^' + identifier + '$', 'm' ).test( query ) ) ) {
							return '<<\'' + identifier + '\'.chop\n' // .chop removes the trailing newline
								+ query + '\n'
								+ identifier;
						}
					}

					// fall back to double quoted
					const escapedQuery = query
						.replace( /\\/g, '\\\\' )
						.replace( /"/g, '\\"' )
						.replace( /#/g, '\\#' )
						.replace( /\n/g, '\\n' );
					return '"' + escapedQuery + '"';
				}
			},
			R: {
				escape: function ( query ) {
					const escapedQuery = query
						.replace( /\\/g, '\\\\' )
						.replace( /'/g, '\\\'' )
						.replace( /\n/g, '\\n' );
					return '\'' + escapedQuery + '\'';
				},
				mimetype: 'text/x-rsrc'
			},
			Matlab: {
				escape: function ( query ) {
					const escapedQuery = query
						.replace( /\\/g, '\\\\' )
						.replace( /'/g, '\'\'' )
						.replace( /\n/g, '\\n' );
					return '\'' + escapedQuery + '\'';
				},
				mimetype: 'text/x-octave'
			},
			listeria: {
				escape: function ( query ) {
					const escapedQuery = query
						.replace( /\|/g, '{{!}}' )
						.replace( /}}/g, '} }' ); // TODO try to exactly preserve query
					return escapedQuery;
				}
			},
			mapframe: {
				escape: JSON.stringify
			}
		};
	}

	/**
	 * @property {string}
	 * @private
	 */
	SELF.prototype._endpoint = null;

	/**
	 * @param {string} currentQuery
	 * @return {jQuery.Promise} yields a list of code examples for the current query
	 * ({ code: string, mimetype: string })
	 */
	SELF.prototype.getExamples = function ( currentQuery ) {
		const self = this;
		const deferred = new $.Deferred();
		const data = {};
		const loadFiles = [];

		$.each( this._languages, function ( name, language ) {
			data[name] = {
				mimetype: 'mimetype' in language ?
					language.mimetype :
					'text/x-' + name.toLowerCase()
			};
			let query = currentQuery;
			if ( 'escape' in language ) {
				query = language.escape( query );
			}
			if ( 'code' in language ) {
				data[name].code = language.code( query );
			} else {
				loadFiles.push(
					$.get(
						'examples/code/' + name + '.txt',
						function ( code ) {
							data[name].code = code
								.replace( '{ENDPOINT_URL}', self._endpoint )
								.replace( '{SPARQL_QUERY}', query );
						},
						'text'
					)
				);
			}
		} );

		$.when.apply( $, loadFiles ).then(
			function () {
				deferred.resolve( data );
			},
			deferred.reject.bind( deferred )
		);

		return deferred.promise();
	};

	return SELF;

}( jQuery ) );
