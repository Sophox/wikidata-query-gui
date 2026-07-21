import { VariableNames } from '../../../VariableNames.mjs';

export const Sparql = ( function ( $ ) {
	'use strict';

	const SPARQL_KEYWORDS = [
		'SELECT',
		'SELECT * WHERE {\n\n}',
		'SELECT (COUNT(*) AS ?count) WHERE {\n\n}',
		'OPTIONAL',
		'OPTIONAL {\n\n}',
		'WHERE',
		'WHERE {\n\n}',
		'ORDER',
		'ORDER BY',
		'DISTINCT',
		'SERVICE',
		'BASE',
		'PREFIX',
		'REDUCED',
		'FROM',
		'LIMIT',
		'OFFSET',
		'HAVING',
		'UNION',
		'SAMPLE',
		'(SAMPLE() AS )',
		'COUNT',
		'(COUNT() AS )',
		'DESC',
		'DESC()',
		'ASC',
		'ASC()',
		'FILTER ()',
		'FILTER NOT EXISTS',
		'FILTER NOT EXISTS {\n\n}',
		'UNION {\n\n}',
		'BIND',
		'BIND ()',
		'GROUP_CONCAT',
		'(GROUP_CONCAT() as )',
		'#defaultView:Map',
		'#defaultView:ImageGrid',
		'#defaultView:BubbleChart',
		'#defaultView:TreeMap',
		'#defaultView:Tree',
		'#defaultView:Timeline',
		'#defaultView:Dimensions',
		'#defaultView:Graph',
		'#defaultView:LineChart',
		'#defaultView:BarChart',
		'#defaultView:ScatterChart',
		'#defaultView:AreaChart',
		'#TEMPLATE={ "template": { "en": "Textual description of template, referencing ?var" }, "variables": { "?var": { "query": "SELECT ?id WHERE { ?id wdt:P31 wd:Q146. }" } } }'
	];

	const BLAZEGRAPH_KEYWORDS = [
		'SELECT ?item ?itemLabel WHERE {\n  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],mul,en". }\n}',
		'SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],mul,en". }',
		'SERVICE wikibase:around {\n    ?place wdt:P625 ?location.\n    bd:serviceParam wikibase:center "[AUTO_COORDINATES]" .\n    bd:serviceParam wikibase:radius "1" .\n    bd:serviceParam wikibase:distance ?dist.\n  }',
		'SERVICE wikibase:box {\n    ?place wdt:P625 ?location.\n    bd:serviceParam wikibase:cornerWest ? .\n    bd:serviceParam wikibase:cornerEast ? .\n  }',
		'hint:Query hint:optimizer "None".'
	];

	const SPARQL_PREDICATES = [
		// wikibase:
		// property predicates
		'wikibase:rank', 'wikibase:badge', 'wikibase:propertyType', 'wikibase:directClaim',
		'wikibase:claim', 'wikibase:statementProperty', 'wikibase:statementValue',
		'wikibase:qualifier', 'wikibase:qualifierValue', 'wikibase:reference', 'wikibase:referenceValue',
		'wikibase:statementValueNormalized', 'wikibase:qualifierValueNormalized',
		'wikibase:referenceValueNormalized', 'wikibase:novalue',
		// entity types
		'wikibase:Property', // 'wikibase:Item' disabled on WDQS for performance reasons
		// data types
		'wikibase:Reference', 'wikibase:Dump', // 'wikibase:Statement' disabled on WDQS for performance reasons
		// ranks
		'wikibase:PreferredRank', 'wikibase:NormalRank', 'wikibase:DeprecatedRank', 'wikibase:BestRank',
		// value types
		'wikibase:TimeValue', 'wikibase:QuantityValue', 'wikibase:GlobecoordinateValue',
		// property types
		'wikibase:WikibaseItem', 'wikibase:CommonsMedia', 'wikibase:GlobeCoordinate',
		'wikibase:Monolingualtext', 'wikibase:Quantity', 'wikibase:String', 'wikibase:Time',
		'wikibase:Url', 'wikibase:ExternalId', 'wikibase:WikibaseProperty', 'wikibase:Math',
		// pageprops
		'wikibase:statements', 'wikibase:sitelinks', 'wikibase:identifiers',
		// time
		'wikibase:timeValue', 'wikibase:timePrecision', 'wikibase:timeTimezone', 'wikibase:timeCalendarModel',
		// quantity
		'wikibase:quantityAmount', 'wikibase:quantityUpperBound', 'wikibase:quantityLowerBound',
		'wikibase:quantityUnit', 'wikibase:quantityNormalized',
		// coordinate
		'wikibase:geoLatitude', 'wikibase:geoLongitude', 'wikibase:geoPrecision', 'wikibase:geoGlobe',
		// other
		'wikibase:wikiGroup',
		// constraints
		'wikibase:hasViolationForConstraint',
		// schema: things
		'schema:about', 'schema:name', 'schema:description', 'schema:dateModified',
		'schema:Article', 'schema:inLanguage', 'schema:isPartOf',
		// rdfs: things
		'rdfs:label', 'rdf:type',
		// skos: things
		'skos:altLabel',
		// xsd:
		'xsd:dateTime', 'xsd:integer', 'xsd:double', 'xsd:decimal',
		// geo:
		'geo:wktLiteral',
		// owl:
		'owl:sameAs',
		// prov:
		'prov:wasDerivedFrom',
		// Lexemes
		'ontolex:LexicalEntry', 'ontolex:Form', 'ontolex:LexicalSense',
		'ontolex:lexicalForm', 'ontolex:sense', 'ontolex:representation',
		'wikibase:lemma', 'wikibase:lexicalCategory', 'wikibase:grammaticalFeature',
		'dct:language'
	];

	const SPARQL_CUSTOM_FUNCTIONS = [
		// wikibase:
		'wikibase:isSomeValue',
		'wikibase:decodeUri'
	];

	// This regex matches all variables, including the ? at the start.
	const VARNAME = new RegExp( VariableNames.VariablePattern, 'g' );

	// This regex is used to move back to the beginning of a word.
	// It matches all characters which are valid in a variable name
	// plus ?, #, and :, because those are also relevant for autocompletion.
	const WORD_BEGIN = new RegExp( '[' + VariableNames.ValidCharacters + '?#:]' );

	// This regex is used to move forward to the end of a word.
	// It matches all characters which are valid in a variable name
	// plus : because that is also relevant for autocompletion.
	const WORD_END = new RegExp( '[' + VariableNames.ValidCharacters + ':]' );

	/**
	 * Code completion for Wikibase entities RDF prefixes in SPARQL completes SPARQL keywords and ?variables
	 *
	 * @class wikibase.queryService.ui.editor.hint.Sparql
	 * @licence GNU GPL v2+
	 *
	 * @author Jonas Kress
	 * @constructor
	 * @param {boolean} [isBlazegraphCompatible=true]
	 */
	const SELF = function Sparql( isBlazegraphCompatible ) {
		this._keywords = [
			...SPARQL_KEYWORDS,
			...( isBlazegraphCompatible === false ? [] : BLAZEGRAPH_KEYWORDS )
		];
	};

	/**
	 * @property {string[]}
	 * @private
	 */
	SELF.prototype._keywords = null;

	/**
	 * Get list of hints
	 *
	 * @param {string} editorContent
	 * @param {string} lineContent
	 * @param {number} lineNum
	 * @param {number} cursorPos
	 * @return {jQuery.Promise} Returns the completion as promise ({list:[], from:, to:})
	 */
	SELF.prototype.getHint = function ( editorContent, lineContent, lineNum, cursorPos ) {
		const currentWord = this._getCurrentWord( lineContent, cursorPos );
		let hintList = [];
		const deferred = new $.Deferred();

		if ( currentWord.word.indexOf( '?' ) === 0 ) {
			hintList = hintList.concat( this._getVariableHints( currentWord.word, this
				._getDefinedVariables( editorContent ) ) );
		}

		hintList = hintList.concat( this._getSPARQLHints( currentWord.word ) );

		if ( hintList.length > 0 ) {
			const hint = this._getHintCompletion( currentWord, hintList, lineNum );
			return deferred.resolve( hint ).promise();
		}

		return deferred.reject().promise();
	};

	/**
	 * @private
	 * @param {string} term
	 * @return {string[]}
	 */
	SELF.prototype._getSPARQLHints = function ( term ) {
		term = term.toLowerCase();
		const list = [];

		$.each( this._keywords, function ( key, keyword ) {
			if ( keyword.toLowerCase().includes( term ) ) {
				list.push( keyword );
			}
		} );

		$.each( SPARQL_PREDICATES, function ( key, keyword ) {
			if ( keyword.toLowerCase().startsWith( term ) ) {
				list.push( keyword );
			}
		} );

		$.each( SPARQL_CUSTOM_FUNCTIONS, function ( key, keyword ) {
			if ( keyword.toLowerCase().startsWith( term ) ) {
				list.push( keyword );
			}
		} );

		return list;
	};

	/**
	 * @private
	 * @param {string} text
	 * @return {string[]}
	 */
	SELF.prototype._getDefinedVariables = function ( text ) {
		const variables = {};

		$.each( text.match( VARNAME ), function ( key, word ) {
			variables[ word ] = true;
		} );

		return Object.keys( variables );
	};

	/**
	 * @private
	 * @param {string} term
	 * @param {string[]} variables
	 * @return {string[]}
	 */
	SELF.prototype._getVariableHints = function ( term, variables ) {
		const list = [];

		if ( !term || term === '?' ) {
			return variables;
		}

		$.each( variables, function ( key, variable ) {
			if ( variable.toLowerCase().indexOf( term.toLowerCase() ) === 0 ) {
				list.push( variable );
			}
		} );

		return list;
	};

	/**
	 * @private
	 * @param {Object} currentWord
	 * @param {Object[]} list
	 * @param {number} lineNumber
	 * @return {Object}
	 */
	SELF.prototype._getHintCompletion = function ( currentWord, list, lineNumber ) {
		const completion = {
			list: []
		};
		completion.from = {
			line: lineNumber,
			char: currentWord.start
		};
		completion.to = {
			line: lineNumber,
			char: currentWord.end
		};
		completion.list = list;

		return completion;
	};

	/**
	 * @private
	 * @param {string} line
	 * @param {number} position
	 * @return {Object}
	 */
	SELF.prototype._getCurrentWord = function ( line, position ) {
		let pos = position - 1;

		if ( pos < 0 ) {
			pos = 0;
		}

		while ( WORD_BEGIN.test( line.charAt( pos ) ) ) {
			pos--;
			if ( pos < 0 ) {
				break;
			}
		}
		const left = pos + 1;

		pos = position;
		while ( WORD_END.test( line.charAt( pos ) ) ) {
			pos++;
			if ( pos >= line.length ) {
				break;
			}
		}
		const right = pos;
		const word = line.substring( left, right );
		return {
			word: word,
			start: left,
			end: right
		};
	};

	return SELF;

}( jQuery ) );
