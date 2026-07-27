class BlazeSelectorBoxQueryTemplater {

	constructor() {
		/* jshint multistr: true */
		this.queryMap = {
			item: {
				suggest: // Find items that are used with a specifc property
						'SELECT ?id ?label ?description WHERE {\
						hint:Query hint:optimizer "None".\
								{\
									SELECT DISTINCT ?id WHERE { ?i <{PROPERTY_URI}> ?id. }\
									LIMIT 100\
								}\
							?id rdfs:label ?label.\
							?id schema:description ?description.\
							FILTER((LANG(?label)) = "{LANGUAGE}")\
							FILTER((LANG(?description)) = "{LANGUAGE}")\
						}\
						LIMIT 100',
				genericSuggest: function () { // Find items that are most often used with the first selected item of the current query
					const popularItemsTemplate =// Find items that have topic's main template
							'SELECT ?id ?label ?description WHERE {\
							hint:Query hint:optimizer "None".\
								{\
									SELECT DISTINCT ?id WHERE { ?id wdt:P1424 ?p. }\
									LIMIT 100\
								}\
								?id rdfs:label ?label.\
								?id schema:description ?description.\
								FILTER((LANG(?label)) = "{LANGUAGE}")\
								FILTER((LANG(?description)) = "{LANGUAGE}")\
							}\
							LIMIT 100';
					if ( this._query.getTriples().length === 0 ) {
						return popularItemsTemplate;
					}

					const template = '{PREFIXES}\n\
							SELECT ?id ?label ?description ?property (?count as ?rank) WITH {\n\
								{QUERY}\n\
							} AS %query WITH {\n\
								SELECT ({VARIABLE} AS ?item) WHERE {\n\
									INCLUDE %query.\n\
								}\n\
							} AS %item WITH {\n\
								SELECT ?value ?property (COUNT(?statement) AS ?count) WHERE {\n\
									INCLUDE %item.\n\
									?item ?p ?statement.\n\
									?statement ?ps ?value.\n\
									?property a wikibase:Property; wikibase:claim ?p; wikibase:statementProperty ?ps.\n\
								}\n\
								GROUP BY ?value ?property\n\
								HAVING(isIRI(?value) && STRSTARTS(STR(?value), STR(wd:Q)))\n\
								ORDER BY DESC(?count)\n\
								LIMIT 100\n\
							} AS %values WHERE {\n\
								INCLUDE %values.\n\
								BIND(?value AS ?id).\n\
								SERVICE wikibase:label {\n\
									bd:serviceParam wikibase:language "[AUTO_LANGUAGE],mul,en".\n\
									?id rdfs:label ?label; schema:description ?description.\n\
								}\n\
							}\n\
							ORDER BY DESC(?count)';
					const variable = this._query.getBoundVariables().shift() || this._query.getTripleVariables().shift();
					let query = this._query.clone().setLimit( 1000 )
						.removeService( 'http://wikiba.se/ontology#label' )
						.addVariable( variable )
						.getQueryString();
					const prefixes = query.match( /.*\bPREFIX\b(.*)/gi ).join( '\n' );

					query = query.replace( /.*\bPREFIX\b.*/gi, '' );
					return template.replace( '{QUERY}', query )
						.replace( '{VARIABLE}', variable )
						.replace( '{PREFIXES}', prefixes );
				},
				search: null,
				instanceOf: // Find items that are used with property 'instance of'
						'SELECT ?id ?label ?description WHERE {\
						hint:Query hint:optimizer "None".\
							{\
								SELECT DISTINCT ?id WHERE { ?i wdt:P31 ?id. }\
								LIMIT 100\
							}\
							?id rdfs:label ?label.\
							?id schema:description ?description.\
							FILTER((LANG(?label)) = "en")\
							FILTER((LANG(?description)) = "en")\
						}\
						LIMIT 100'
			},
			property: {
				suggest: // Find properties that are used with a specific item
					'SELECT ?id ?label ?description WHERE {\
					hint:Query hint:optimizer "None".\
						{\
							SELECT DISTINCT ?id WHERE {\
							?i ?prop <{ITEM_URI}>.\
							?id ?x ?prop.\
							?id rdf:type wikibase:Property.\
							}\
							LIMIT 100\
						}\
					?id rdfs:label ?label.\
					?id schema:description ?description.\
					FILTER((LANG(?label)) = "{LANGUAGE}")\
					FILTER((LANG(?description)) = "{LANGUAGE}")\
					}\
					LIMIT 100',
				genericSuggest: function () { // Find properties that are most often used with the first selected item of the current query

					const genericTemplate = // Find properties that are most often used with all items
					'SELECT ?id ?label ?description (?count as ?rank) WITH {\
						SELECT ?pred (COUNT(?value) AS ?count) WHERE\
						{\
						?subj ?pred ?value .\
						} GROUP BY ?pred ORDER BY DESC(?count) LIMIT 1000\
						} AS %inner\
					WHERE {\
						INCLUDE %inner\
						?id wikibase:claim ?pred.\
						?id rdfs:label ?label.\
						?id schema:description ?description.\
						FILTER((LANG(?label)) = "en")\
						FILTER((LANG(?description)) = "en")\
					} ORDER BY DESC(?count)\
					LIMIT 100';

					if ( this._query.getTriples().length === 0 ) {
						return genericTemplate;
					}

					const template = '{PREFIXES}\n\
						SELECT ?id ?label ?description (?count as ?rank) WITH {\n\
							{QUERY}\n\
						} AS %query WITH {\n\
							SELECT ({VARIABLE} AS ?item) WHERE {\n\
								INCLUDE %query.\n\
							}\n\
						} AS %item WITH {\n\
							SELECT ?property (COUNT(?statement) AS ?count) WHERE {\n\
								INCLUDE %item.\n\
								?item ?p ?statement.\n\
								?property a wikibase:Property; wikibase:claim ?p.\n\
							}\n\
							GROUP BY ?property\n\
							ORDER BY DESC(?count)\n\
							LIMIT 100\n\
						} AS %properties WHERE {\n\
							INCLUDE %properties.\n\
							BIND(?property AS ?id).\n\
							SERVICE wikibase:label {\n\
								bd:serviceParam wikibase:language "[AUTO_LANGUAGE],mul,en".\n\
								?id rdfs:label ?label; schema:description ?description.\n\
							}\n\
						}\n\
						ORDER BY DESC(?count)';
					const variable = this._query.getBoundVariables().shift() || this._query.getTripleVariables().shift();
					let query = this._query.clone()
						.setLimit( 500 )
						.removeService( 'http://wikiba.se/ontology#label' )
						.addVariable( variable )
						.getQueryString();
					const prefixes = query.match( /.*\bPREFIX\b(.*)/gi ).join( '\n' );

					query = query.replace( /.*\bPREFIX\b.*/gi, '' );
					return template.replace( '{QUERY}', query )
						.replace( '{VARIABLE}', variable )
						.replace( '{PREFIXES}', prefixes );
				},
				search: null,
				seeAlso: // Read see also property from a specific property
					'SELECT ?id ?label ?description WHERE {\
						BIND( <{PROPERTY_URI}> as ?prop).\
						?props ?x  ?prop.\
						?props rdf:type wikibase:Property.\
						?props wdt:P1659 ?id.\
						?id rdfs:label ?label.\
						?id schema:description ?description.\
						FILTER((LANG(?label)) = "{LANGUAGE}")\
						FILTER((LANG(?description)) = "{LANGUAGE}")\
					}'
			},

			sparql: {
				search:
					'SELECT ?id ?label ?description WITH {\
						{SPARQL}\
						} AS %inner\
					WHERE {\
						INCLUDE %inner\
						?id rdfs:label ?label.\
						?id schema:description ?description.\
						FILTER((LANG(?label)) = "{LANGUAGE}")\
						FILTER((LANG(?description)) = "{LANGUAGE}")\
						FILTER(STRSTARTS(LCASE(?label), LCASE("{TERM}")))\
					} ORDER BY DESC(?count)\
					LIMIT 100',
				suggest:
					'SELECT ?id ?label ?description WITH {\
					{SPARQL}\
					} AS %inner\
				WHERE {\
					INCLUDE %inner\
					?id rdfs:label ?label.\
					?id schema:description ?description.\
					FILTER((LANG(?label)) = "{LANGUAGE}")\
					FILTER((LANG(?description)) = "{LANGUAGE}")\
				} ORDER BY DESC(?count)\
				LIMIT 100'
			}
		};
	}

	/**
	 * The map of generic sparql queries
	 *
	 * @returns {Object}
	 */
	getSparqlQueries() {
		return this.queryMap.sparql;
	}

	/**
	 * The map of entity-based queries
	 *
	 * @param {string} entityType
	 * @returns {Object}
	 */
	getQueriesByEntityType( entityType ) {
		return this.queryMap[ entityType ];
	}

}

class QLeverSelectorBoxQueryTemplater extends BlazeSelectorBoxQueryTemplater {

	constructor() {
		super();
		/* jshint multistr: true */
		this.queryMap = {
			item: {
				suggest: // Find items that are used with a specifc property
						'SELECT ?id ?label ?description WHERE {\
						hint:Query hint:optimizer "None".\
								{\
									SELECT DISTINCT ?id WHERE { ?i <{PROPERTY_URI}> ?id. }\
									LIMIT 100\
								}\
							?id rdfs:label ?label.\
							?id schema:description ?description.\
							FILTER((LANG(?label)) = "{LANGUAGE}")\
							FILTER((LANG(?description)) = "{LANGUAGE}")\
						}\
						LIMIT 100',
				genericSuggest: function () { // Find items that are most often used with the first selected item of the current query
					const popularItemsTemplate =// Find items that have topic's main template
							'SELECT ?id ?label ?description WHERE {\
							hint:Query hint:optimizer "None".\
								{\
									SELECT DISTINCT ?id WHERE { ?id wdt:P1424 ?p. }\
									LIMIT 100\
								}\
								?id rdfs:label ?label.\
								?id schema:description ?description.\
								FILTER((LANG(?label)) = "{LANGUAGE}")\
								FILTER((LANG(?description)) = "{LANGUAGE}")\
							}\
							LIMIT 100';
					if ( this._query.getTriples().length === 0 ) {
						return popularItemsTemplate;
					}

					const template = '{PREFIXES}\n\
							SELECT ?id ?label ?description ?property (?count AS ?rank) WHERE {\n\
							{\n\
								SELECT ?value ?property (COUNT(?statement) AS ?count) WHERE {\n\
								{\n\
									SELECT ({VARIABLE} AS ?item) WHERE {\n\
									{\n\
										{QUERY}\n\
									}.\n\
									}\n\
								}.\n\
								?item ?p ?statement .\n\
								?statement ?ps ?value .\n\
								?property <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> wikibase:Property .\n\
								?property wikibase:claim ?p .\n\
								?property wikibase:statementProperty ?ps .\n\
								}\n\
								GROUP BY ?value ?property\n\
								HAVING(ISIRI(?value) && STRSTARTS(STR(?value), STR(wd:Q)))\n\
								ORDER BY DESC(?count)\n\
								LIMIT 100\n\
							}.\n\
							BIND(?value AS ?id).\n\
							OPTIONAL { ?id <http://www.w3.org/2000/01/rdf-schema#label> ?label FILTER( LANG(?label) = "[AUTO_LANGUAGE]" ) }\n\
							OPTIONAL { ?id <http://www.w3.org/2000/01/rdf-schema#label> ?label FILTER( LANG(?label) = "mul" ) }\n\
							OPTIONAL { ?id <http://www.w3.org/2000/01/rdf-schema#label> ?label FILTER( LANG(?label) = "en" ) }\n\
							OPTIONAL { ?id <http://schema.org/description> ?description FILTER( LANG(?description) = "[AUTO_LANGUAGE]" ) }\n\
							OPTIONAL { ?id <http://schema.org/description> ?description FILTER( LANG(?description) = "mul" ) }\n\
							OPTIONAL { ?id <http://schema.org/description> ?description FILTER( LANG(?description) = "en" ) }\n\
							}\n\
							ORDER BY DESC(?count)';
					const variable = this._query.getBoundVariables().shift() || this._query.getTripleVariables().shift();
					let query = this._query.clone().setLimit( 1000 )
						.removeService( 'http://wikiba.se/ontology#label' )
						.addVariable( variable )
						.getQueryString();
					const prefixes = query.match( /.*\bPREFIX\b(.*)/gi ).join( '\n' );

					query = query.replace( /.*\bPREFIX\b.*/gi, '' );
					return template.replace( '{QUERY}', query )
						.replace( '{VARIABLE}', variable )
						.replace( '{PREFIXES}', prefixes + '\nPREFIX wikibase: <http://wikiba.se/ontology#>\n\
							PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\n\
							PREFIX schema: <http://schema.org/>\n' );
				},
				search: null,
				instanceOf: // Find items that are used with property 'instance of'
						'SELECT ?id ?label ?description WHERE {\
						hint:Query hint:optimizer "None".\
							{\
								SELECT DISTINCT ?id WHERE { ?i wdt:P31 ?id. }\
								LIMIT 100\
							}\
							?id rdfs:label ?label.\
							?id schema:description ?description.\
							FILTER((LANG(?label)) = "en")\
							FILTER((LANG(?description)) = "en")\
						}\
						LIMIT 100'
			},
			property: {
				suggest: // Find properties that are used with a specific item
					'SELECT ?id ?label ?description WHERE {\
					hint:Query hint:optimizer "None".\
						{\
							SELECT DISTINCT ?id WHERE {\
							?i ?prop <{ITEM_URI}>.\
							?id ?x ?prop.\
							?id rdf:type wikibase:Property.\
							}\
							LIMIT 100\
						}\
					?id rdfs:label ?label.\
					?id schema:description ?description.\
					FILTER((LANG(?label)) = "{LANGUAGE}")\
					FILTER((LANG(?description)) = "{LANGUAGE}")\
					}\
					LIMIT 100',
				genericSuggest: function () { // Find properties that are most often used with the first selected item of the current query

					const genericTemplate = // Find properties that are most often used with all items
					'PREFIX wikibase: <http://wikiba.se/ontology#>\
					PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\
					PREFIX schema: <http://schema.org/>\nSELECT ?id ?label ?description (?count as ?rank) WHERE {\
						{\
							SELECT ?pred (COUNT(?value) AS ?count) WHERE {\
								?subj ?pred ?value .\
							} GROUP BY ?pred ORDER BY DESC(?count) LIMIT 1000\
						}\
						?id wikibase:claim ?pred.\
						?id rdfs:label ?label.\
						?id schema:description ?description.\
						FILTER((LANG(?label)) = "en")\
						FILTER((LANG(?description)) = "en")\
					} ORDER BY DESC(?count)\
					LIMIT 100';

					if ( this._query.getTriples().length === 0 ) {
						return genericTemplate;
					}

					const template = '{PREFIXES}\n\
						SELECT ?id ?label ?description (?count AS ?rank) WHERE {\
							{\
								SELECT ?property (COUNT(?statement) AS ?count) WHERE {\
									{\
										SELECT (?item AS ?item) WHERE {\
											{\
												{QUERY}\
											}.\
									}\
								}.\
								?item ?p ?statement.\
								?property <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> wikibase:Property.\
								?property wikibase:claim ?p.\
								}\
								GROUP BY ?property\
								ORDER BY DESC(?count)\
								LIMIT 100\
							}.\
							BIND(?property AS ?id).\
							OPTIONAL { ?id <http://www.w3.org/2000/01/rdf-schema#label> ?label FILTER( LANG(?label) = "[AUTO_LANGUAGE]" ) }\
							OPTIONAL { ?id <http://www.w3.org/2000/01/rdf-schema#label> ?label FILTER( LANG(?label) = "mul" ) }\
							OPTIONAL { ?id <http://www.w3.org/2000/01/rdf-schema#label> ?label FILTER( LANG(?label) = "en" ) }\
							OPTIONAL { ?id <http://schema.org/description> ?description FILTER( LANG(?description) = "[AUTO_LANGUAGE]" ) }\
							OPTIONAL { ?id <http://schema.org/description> ?description FILTER( LANG(?description) = "mul" ) }\
							OPTIONAL { ?id <http://schema.org/description> ?description FILTER( LANG(?description) = "en" ) }\
						}\
						ORDER BY DESC(?count)';
					const variable = this._query.getBoundVariables().shift() || this._query.getTripleVariables().shift();
					let query = this._query.clone()
						.setLimit( 500 )
						.removeService( 'http://wikiba.se/ontology#label' )
						.addVariable( variable )
						.getQueryString();
					const prefixes = query.match( /.*\bPREFIX\b(.*)/gi ).join( '\n' );

					query = query.replace( /.*\bPREFIX\b.*/gi, '' );
					return template.replace( '{QUERY}', query )
						.replace( '{VARIABLE}', variable )
						.replace( '{PREFIXES}', prefixes + '\nPREFIX wikibase: <http://wikiba.se/ontology#>\n\
							PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\n\
							PREFIX schema: <http://schema.org/>\n' );
				},
				search: null,
				seeAlso: // Read see also property from a specific property
					'SELECT ?id ?label ?description WHERE {\
						BIND( <{PROPERTY_URI}> as ?prop).\
						?props ?x  ?prop.\
						?props rdf:type wikibase:Property.\
						?props wdt:P1659 ?id.\
						?id rdfs:label ?label.\
						?id schema:description ?description.\
						FILTER((LANG(?label)) = "{LANGUAGE}")\
						FILTER((LANG(?description)) = "{LANGUAGE}")\
					}'
			},

			sparql: {
				search:
					'PREFIX wikibase: <http://wikiba.se/ontology#>\
					PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\
					PREFIX schema: <http://schema.org/>\
					SELECT ?id ?label ?description WHERE {\
						{ {SPARQL} }.\
						?id rdfs:label ?label.\
						?id schema:description ?description.\
						FILTER((LANG(?label)) = \"{LANGUAGE}\")\
						FILTER((LANG(?description)) = \"{LANGUAGE}\")\
						FILTER(STRSTARTS(LCASE(?label), LCASE(\"{TERM}\")))\
					} ORDER BY DESC(?count) LIMIT 100',
				suggest:
					'PREFIX wikibase: <http://wikiba.se/ontology#>\
						PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\
						PREFIX schema: <http://schema.org/>\
						SELECT ?id ?label ?description WHERE {\
						{ {SPARQL} }\
						?id rdfs:label ?label.\
						?id schema:description ?description.\
						FILTER((LANG(?label)) = \"{LANGUAGE}\")\
						FILTER((LANG(?description)) = \"{LANGUAGE}\")\
					} ORDER BY DESC(?count) LIMIT 100'
			}
		};
	}
}

/**
 * Creates a query build for the provided query engine.
 *
 * @param {?boolean} isBlazegraphCompatible
 */
export const createQueryTemplater = function ( isBlazegraphCompatible ) {
	'use strict';
	if ( isBlazegraphCompatible ) {
		return new BlazeSelectorBoxQueryTemplater();
	}
	return new QLeverSelectorBoxQueryTemplater();
};
