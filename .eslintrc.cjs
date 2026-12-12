module.exports = {
	root: true,
	extends: [
		'wikimedia/client',
		'wikimedia/jquery',
		'wikimedia/mediawiki'
	],
	globals: {
		QUnit: 'readonly',
		jQuery: 'readonly',
		sinon: 'readonly'
	},
	plugins: [
		'promise',
		'compat'
	],
	parser: "@babel/eslint-parser",
	parserOptions: {
		requireConfigFile: false,
		babelOptions: {
			babelrc: false,
			configFile: false,
		},
		sourceType: "module",
		allowImportExportEverywhere: true
	},
	rules: {
		'no-jquery/no-jquery-ui': 'off',
		'no-jquery/no-global-selector': 'off',
		'no-underscore-dangle': 'off',
		'max-len': 'off',
		'one-var': [ 'error', { 'initialized': 'never' } ],
		'operator-linebreak': 'off',
		'promise/no-native': 'error',
		'valid-jsdoc': 'off',
		'vars-on-top': 'off',
		'wrap-iife': 'off',

		// rules deactivated because they conflict with the current code
		'arrow-body-style': 'off',
		'block-scoped-var': 'off',
		'brace-style': 'off',
		'computed-property-spacing': 'off',
		'mediawiki/class-doc': 'off',
		'no-case-declarations': 'off',
		'no-empty-character-class': 'off',
		'no-new': 'off',
		'no-shadow': 'off',
		'no-tabs': 'off',
		'no-undef': 'off',
		'no-unreachable-loop': 'off',
		'no-useless-concat': 'off',
		'no-useless-escape': 'off',
		'no-unused-vars': 'off',
		'prefer-arrow-callback': 'off',
		'prefer-const': [ 'error', { 'ignoreReadBeforeAssign': true } ],
		'quote-props': 'off',
		'jsdoc/require-param': 'off',
		'jsdoc/require-returns': 'off',
		'jsdoc/no-undefined-types': 'off',
		'jsdoc/check-tag-names': 'off',
		'mediawiki/no-storage': 'off',
		'no-jquery/no-done-fail': 'off',
		'no-jquery/no-proxy': 'off',
		'no-jquery/no-each-util': 'off',
		'no-jquery/no-extend': 'off',
		'no-jquery/no-event-shorthand': 'off',
		'no-jquery/no-parse-html-literal': 'off',
		'no-jquery/variable-pattern': 'off',
		'no-jquery/no-error': 'off',
		'no-jquery/no-unique': 'off',
		'no-jquery/no-sizzle': 'off',
		'no-jquery/no-bind': 'off',
		'no-jquery/no-now': 'off',
		'no-jquery/no-fade': 'off',
		'no-jquery/no-map-util': 'off',
		'no-jquery/no-class-state': 'off',
		'unicorn/prefer-date-now': 'off',
		'unicorn/prefer-includes': 'off',
		'unicorn/prefer-string-slice': 'off'
	},
	overrides: [
		{
			// Sophox Map Editor: OSM tag and column names like tag_1, async/await with native promises,
			// and console diagnostics for editors of the data
			files: [
				'wikibase/queryService/ui/resultBrowser/EditorResultBrowser.mjs',
				'wikibase/queryService/ui/resultBrowser/helper/Editor*.mjs',
				'wikibase/tests/queryService/ui/resultBrowser/helper/EditorData.test.mjs'
			],
			rules: {
				camelcase: 'off',
				'no-console': 'off',
				'promise/no-native': 'off'
			}
		}
	]
};
