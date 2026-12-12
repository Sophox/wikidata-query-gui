import { SelectorBox } from '../../../../queryService/ui/queryHelper/SelectorBox.mjs';
import { SparqlQuery } from '../../../../queryService/ui/queryHelper/SparqlQuery.mjs';
import { api as wikibaseQueryServiceApi } from '../../../../queryService/api/api.mjs';
import { Sparql } from '../../../../queryService/api/Sparql.mjs';

( function ( QUnit ) {
	'use strict';

	/* jshint multistr: true */
	const TEST_CASES = [
		{
			name: 'Get item suggest template, no named queries',
			sparqlOut: 'SELECT ?id ?label ?description WHERE {\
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
			sparlqIn: null,
			term: null,
			type: 'item',
			triple: {
				object: 'http://www.wikidata.org/entity/Q673',
				predicate: 'http://www.wikidata.org/prop/direct/P8345',
				subject: '?One_Piece'
			}
		},
		{
			name: 'Get item suggest template, no named queries (QLever)',
			engine: 'qlever',
			sparqlOut: 'SELECT ?id ?label ?description WHERE {\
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
			sparlqIn: null,
			term: null,
			type: 'item',
			triple: {
				object: 'http://www.wikidata.org/entity/Q673',
				predicate: 'http://www.wikidata.org/prop/direct/P8345',
				subject: '?One_Piece'
			}
		},
		{
			name: 'Get generic popular items suggest template',
			sparqlOut: 'SELECT ?id ?label ?description WHERE {\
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
						LIMIT 100',
			sparlqIn: ' ',
			term: null,
			type: 'item',
			triple: null
		},
		{
			name: 'Get generic popular items suggest template (QLever)',
			engine: 'qlever',
			sparqlOut: 'SELECT ?id ?label ?description WHERE {\
							{\
								SELECT DISTINCT ?id WHERE { ?id wdt:P1424 ?p. }\
								LIMIT 100\
							}\
							?id rdfs:label ?label.\
							?id schema:description ?description.\
							FILTER((LANG(?label)) = "{LANGUAGE}")\
							FILTER((LANG(?description)) = "{LANGUAGE}")\
						}\
						LIMIT 100',
			sparlqIn: ' ',
			term: null,
			type: 'item',
			triple: null
		},
		{
			name: 'Get generic items suggest template',
			sparqlOut: 'PREFIX wdt: <https://wikidata.org/property>\n\
						PREFIX wd: <https://wikidata.org/item>\n\
						SELECT ?id ?label ?description ?property (?count as ?rank) WITH {\n\
							SELECT (COUNT(*) AS ?count) ?item WHERE { ?item wdt:P31 wd:Q5. }\n\
							LIMIT 1000\n\
						} AS %query WITH {\n\
							SELECT (?item AS ?item) WHERE {\n\
								INCLUDE %query.\n\
							}\n\
						} AS %item WITH {\n\
							SELECT ?value ?property (COUNT(?statement) AS ?count) WHERE {\n\
								INCLUDE %item.\n\
								?item ?p ?statement.\n\
								?statement ?ps ?value.\n\
								?property a wikibase:Property;\n\
								wikibase:claim ?p;\n\
								wikibase:statementProperty ?ps.\n\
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
								?id rdfs:label ?label;\n\
								schema:description ?description.\n\
							}\n\
						}\n\
						ORDER BY DESC(?count)',
			sparlqIn: 'SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }',
			prefixes: { wdt: 'https://wikidata.org/property', wd: 'https://wikidata.org/item' },
			term: null,
			type: 'item',
			triple: null
		},
		{
			name: 'Get generic items suggest template (QLever)',
			engine: 'qlever',
			sparqlOut: 'PREFIX wdt: <https://wikidata.org/property>\n\
						PREFIX wd: <https://wikidata.org/item>\n\
						PREFIX wikibase: <http://wikiba.se/ontology#>\n\
						PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\n\
						PREFIX schema: <http://schema.org/>\n\
						SELECT ?id ?label ?description ?property (?count AS ?rank) WHERE {\n\
						{\n\
							SELECT ?value ?property (COUNT(?statement) AS ?count) WHERE {\n\
							{\n\
								SELECT (?item AS ?item) WHERE {\n\
								{\n\
									SELECT (COUNT(*) AS ?count) ?item WHERE {\n\
									?item wdt:P31 wd:Q5.\n\
									}\n\
									LIMIT 1000\n\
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
						ORDER BY DESC(?count)',
			sparlqIn: 'SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }',
			prefixes: { wdt: 'https://wikidata.org/property', wd: 'https://wikidata.org/item' },
			term: null,
			type: 'item',
			triple: null
		},
		{
			name: 'Get property suggest template, no named queries',
			sparqlOut: 'SELECT ?id ?label ?description WHERE {\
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
			sparlqIn: null,
			term: null,
			type: 'property',
			triple: {
				object: 'http://www.wikidata.org/entity/Q673',
				predicate: 'http://www.wikidata.org/prop/direct/P8345',
				subject: '?One_Piece'
			}
		},
		{
			name: 'Get property suggest template, no named queries (QLever)',
			engine: 'qlever',
			sparqlOut: 'SELECT ?id ?label ?description WHERE {\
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
			sparlqIn: null,
			term: null,
			type: 'property',
			triple: {
				object: 'http://www.wikidata.org/entity/Q673',
				predicate: 'http://www.wikidata.org/prop/direct/P8345',
				subject: '?One_Piece'
			}
		},
		{
			name: 'Get generic popular properties suggest template',
			sparqlOut: 'SELECT ?id ?label ?description (?count as ?rank) WITH {\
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
					LIMIT 100',
			sparlqIn: ' ',
			term: null,
			type: 'property',
			triple: null
		},
		{
			name: 'Get generic popular properties suggest template (QLever)',
			engine: 'qlever',
			sparqlOut: 'PREFIX wikibase: <http://wikiba.se/ontology#>\n\
						PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\n\
						PREFIX schema: <http://schema.org/>\n\
						SELECT ?id ?label ?description (?count as ?rank) WHERE {\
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
						LIMIT 100',
			sparlqIn: ' ',
			term: null,
			type: 'property',
			triple: null
		},
		{
			name: 'Get generic properties suggest template',
			sparqlOut: 'PREFIX wdt: <https://wikidata.org/property>\n\
						PREFIX wd: <https://wikidata.org/item>\n\
						SELECT ?id ?label ?description (?count as ?rank) WITH {\n\
							SELECT (COUNT(*) AS ?count) ?item WHERE { ?item wdt:P31 wd:Q5. }\n\
							LIMIT 500\n\
						} AS %query WITH {\n\
							SELECT (?item AS ?item) WHERE {\n\
								INCLUDE %query.\n\
							}\n\
						} AS %item WITH {\n\
							SELECT ?property (COUNT(?statement) AS ?count) WHERE {\n\
								INCLUDE %item.\n\
								?item ?p ?statement.\n\
								?property a wikibase:Property;\n\
								wikibase:claim ?p.\n\
							}\n\
							GROUP BY ?property\n\
							ORDER BY DESC(?count)\n\
							LIMIT 100\n\
						} AS %properties WHERE {\n\
							INCLUDE %properties.\n\
							BIND(?property AS ?id).\n\
							SERVICE wikibase:label {\n\
								bd:serviceParam wikibase:language "[AUTO_LANGUAGE],mul,en".\n\
								?id rdfs:label ?label;\n\
								schema:description ?description.\n\
							}\n\
						}\n\
						ORDER BY DESC(?count)',
			sparlqIn: 'SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }',
			prefixes: { wdt: 'https://wikidata.org/property', wd: 'https://wikidata.org/item' },
			term: null,
			type: 'property',
			triple: null
		},
		{
			name: 'Get generic properties suggest template (QLever)',
			engine: 'qlever',
			sparqlOut: 'PREFIX wdt: <https://wikidata.org/property>\
						PREFIX wd: <https://wikidata.org/item>\
						PREFIX wikibase: <http://wikiba.se/ontology#>\
						PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\
						PREFIX schema: <http://schema.org/>\
						SELECT ?id ?label ?description (?count AS ?rank) WHERE {\
							{\
								SELECT ?property (COUNT(?statement) AS ?count) WHERE {\
									{\
										SELECT (?item AS ?item) WHERE {\
											{\
												SELECT (COUNT(*) AS ?count) ?item WHERE {\
												?item wdt:P31 wd:Q5.\
											}\
											LIMIT 500\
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
						ORDER BY DESC(?count)',
			sparlqIn: 'SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }',
			prefixes: { wdt: 'https://wikidata.org/property', wd: 'https://wikidata.org/item' },
			term: null,
			type: 'property',
			triple: null
		},
		{
			name: 'Sparql suggest',
			sparqlOut: 'SELECT ?id ?label ?description WITH {\
					SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }\
				} AS %inner WHERE {\
					INCLUDE %inner ?id rdfs:label ?label.\
					?id schema:description ?description.\
					FILTER((LANG(?label)) = \"{LANGUAGE}\")\
					FILTER((LANG(?description)) = \"{LANGUAGE}\")\
				} ORDER BY DESC(?count) LIMIT 100',
			sparqlTemplateInput: 'SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }',
			prefixes: { wdt: 'https://wikidata.org/property', wd: 'https://wikidata.org/item' }
		},
		{
			name: 'Sparql suggest (QLever)',
			engine: 'qlever',
			sparqlOut: 'PREFIX wikibase: <http://wikiba.se/ontology#>\
					PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\
					PREFIX schema: <http://schema.org/>\
					SELECT ?id ?label ?description WHERE {\
					{ SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . } }\
					?id rdfs:label ?label.\
					?id schema:description ?description.\
					FILTER((LANG(?label)) = \"{LANGUAGE}\")\
					FILTER((LANG(?description)) = \"{LANGUAGE}\")\
				} ORDER BY DESC(?count) LIMIT 100',
			sparqlTemplateInput: 'SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }',
			prefixes: { wdt: 'https://wikidata.org/property', wd: 'https://wikidata.org/item' }
		},
		{
			name: 'Sparql search',
			sparqlOut: 'SELECT ?id ?label ?description WITH {\
					SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }\
				} AS %inner WHERE {\
					INCLUDE %inner\
					?id rdfs:label ?label.\
					?id schema:description ?description.\
					FILTER((LANG(?label)) = \"{LANGUAGE}\")\
					FILTER((LANG(?description)) = \"{LANGUAGE}\")\
					FILTER(STRSTARTS(LCASE(?label), LCASE(\"{TERM}\")))\
				} ORDER BY DESC(?count) LIMIT 100',
			sparqlTemplateInput: 'SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }',
			prefixes: { wdt: 'https://wikidata.org/property', wd: 'https://wikidata.org/item' },
			term: 'Some term'
		},
		{
			name: 'Sparql search (QLever)',
			engine: 'qlever',
			sparqlOut: 'PREFIX wikibase: <http://wikiba.se/ontology#>\
				PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\
				PREFIX schema: <http://schema.org/>\
				SELECT ?id ?label ?description WHERE {\
					{ SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . } }.\
					?id rdfs:label ?label.\
					?id schema:description ?description.\
					FILTER((LANG(?label)) = \"{LANGUAGE}\")\
					FILTER((LANG(?description)) = \"{LANGUAGE}\")\
					FILTER(STRSTARTS(LCASE(?label), LCASE(\"{TERM}\")))\
				} ORDER BY DESC(?count) LIMIT 100',
			sparqlTemplateInput: 'SELECT (COUNT(*) AS ?count) WHERE { ?item wdt:P31 wd:Q5 . }',
			prefixes: { wdt: 'https://wikidata.org/property', wd: 'https://wikidata.org/item' },
			term: 'Some term'
		}
	];

	QUnit.module( 'wikibase.queryService.ui.queryHelper.SelectorBox' );

	QUnit.test( 'When instantiating SelectorBox there should be no error ', function ( assert ) {
		assert.expect( 2 );
		const api = new wikibaseQueryServiceApi.Wikibase();
		const sparqlApl = new Sparql( 'https://example.com' );
		const selectorBox = new SelectorBox( api, sparqlApl );

		assert.ok( true, 'Instantiating must not throw an error' );
		assert.ok( ( selectorBox instanceof SelectorBox ),
			'Instantiating must not throw an error' );
	} );

	TEST_CASES.forEach( ( test ) => QUnit.test( test.name, function ( assert ) {
		const api = new wikibaseQueryServiceApi.Wikibase();
		const sparqlApl = new Sparql( 'https://example.com', 'en', test.engine );
		const selectorBox = new SelectorBox( api, sparqlApl );
		if ( test.sparlqIn ) {
			const sparqlInput = new SparqlQuery();
			sparqlInput.parse( test.sparlqIn, test.prefixes );
			selectorBox.setQuery( sparqlInput );
		}
		const query = selectorBox._getSparqlTemplate( test.term, test.type, test.triple, test.sparqlTemplateInput );
		assert.equal( query.replace( /\s+/g, ' ' ).trim(), test.sparqlOut.replace( /\s+/g, ' ' ).trim(), 'Expected query to match' );
	} ) );

}( QUnit ) );
