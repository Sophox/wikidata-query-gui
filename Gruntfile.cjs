/* jshint node:true */
module.exports = function ( grunt ) {
	'use strict';
	require( 'load-grunt-tasks' )( grunt );
	grunt.loadNpmTasks( 'grunt-rollup' );
	const crypto = require( 'crypto' );
	const fs = require( 'node:fs' );
	const terser = require( '@rollup/plugin-terser' );
	const pkg = grunt.file.readJSON( 'package.json' );
	const buildFolder = 'build';

	grunt.initConfig( {
		pkg: pkg,
		jshint: {
			options: {
				jshintrc: true
			},
			all: [
				'**/*.cjs', '**/*.mjs', '!dist/**', '!' + buildFolder + '/**', '!target/**',
				// Sophox Map Editor: OSM tag names like tag_1, ProgressEvent etc.; linted with eslint instead
				'!wikibase/queryService/ui/resultBrowser/EditorResultBrowser.mjs',
				'!wikibase/queryService/ui/resultBrowser/helper/Editor*.mjs',
				'!wikibase/tests/queryService/ui/resultBrowser/helper/EditorData.test.mjs'
			]
		},
		eslint: {
			all: [ '*.mjs', '*.cjs', 'wikibase/**/*.mjs', 'wikibase/**/*.cjs', 'tests/**/*.mjs', 'test/**/*.cjs' ],
			options: {
				fix: grunt.option( 'fix' ) || false
			}
		},
		jsonlint: {
			all: [
				'**/*.json', '!node_modules/**', '!vendor/**', '!dist/**', '!' + buildFolder + '/**', '!polestar/**', '!target/**'
			]
		},
		connect: {
			server: {
				options: {
					port: 8001,
					base: '.'
				}
			}
		},
		qunit: {
			all: [ /* see options.urls */ ],
			options: {
				urls: [
					// port 8001 served by 'connect' task above
					'http://localhost:8001/wikibase/tests/index.html',
					'http://localhost:8001/wikibase/tests/QueryHelper.html'
				],
				puppeteer: {
					headless: true,
					/*
					 * no-sandbox mode is needed to make qunit work with docker.
					 * It would be nice to do this optionally, so local test runs are still sandboxed...
					 */
					args: [ '--no-sandbox', '--disable-setuid-sandbox' ],
					/*
					 * In case PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true is set, we
					 * need a way to set the Chrome path using an environment
					 * variable.
					 * When grunt-contrib-qunit updates to Puppeteer 1.8.0+, we
					 * can replace that by setting PUPPETEER_EXECUTABLE_PATH in
					 * package.json
					 */
					executablePath: process.env.CHROME_BIN || null
				}
			}
		},
		less: {
			all: {
				files: {
					'style.css': 'style.less'
				}
			}
		},
		stylelint: {
			all: [
				'style.less'
			]
		},
		banana: {
			all: 'i18n/',
			options: {
				disallowBlankTranslations: false,
				requireKeyPrefix: 'wdqs-'
			}
		},
		clean: {
			release: [
				buildFolder
			],
			deploy: [
				buildFolder + '/*',
				'!' + buildFolder + '/custom-config.json',
				'!' + buildFolder + '/.git/**'
			]
		},
		useminPrepare: {
			html: [
				'index.html', 'embed.html'
			],
			options: {
				dest: buildFolder
			}
		},
		concat: {},
		uglify: {},
		copy: {
			release: {
				files: [
					{ // bootstrap icons
						expand: true,
						flatten: true,
						src: [
							'**/*.{eot,ttf,woff,woff2}'
						],
						dest: buildFolder + '/fonts/',
						filter: 'isFile'
					},
					{ // uls images
						expand: true,
						flatten: true,
						src: [
							'**/jquery.uls/images/*.{png,jpg,svg}'
						],
						dest: buildFolder + '/images/',
						filter: 'isFile'
					},
					{ // jstree
						expand: true,
						flatten: true,
						src: [
							'**/jstree/**/*.{png,gif}'
						],
						dest: buildFolder + '/css/',
						filter: 'isFile'
					},
					{ // leaflet fullscreen images
						expand: true,
						flatten: true,
						src: [
							'throbbler.gif',
							'**/leaflet-fullscreen/**/*.png'
						],
						dest: buildFolder + '/css/',
						filter: 'isFile'
					},
					{ // leaflet images
						expand: true,
						flatten: true,
						src: [
							'**/leaflet/dist/images/*.png',
							'**/leaflet-minimap/dist/images/*.svg'
						],
						dest: buildFolder + '/css/images',
						filter: 'isFile'
					}, {
						expand: true,
						cwd: './',
						src: [
							'*.html',
							'github.svg', 'templates.mustache', 'land.js',
							'logo.svg', 'logo-embed.svg', 'robots.txt', 'favicon.*'
						],
						dest: buildFolder
					}, {
						expand: true,
						src: [
							'**/polestar/**'
						],
						dest: buildFolder
					}, {
						expand: true,
						cwd: './node_modules/mathjax/es5/',
						src: [
							'output/chtml/fonts/woff-v2/*.woff'
						],
						dest: buildFolder + '/js'
					}, {
						expand: true,
						src: [
							'examples/code/*.txt'
						],
						dest: buildFolder,
						filter: 'isFile'
					},
					{ // json config
						expand: false,
						src: [
							'default-config.json'
						],
						dest: buildFolder + '/default-config.json',
						filter: 'isFile'
					},
					{ // Sophox overrides
						expand: false,
						src: [
							'custom-config.json'
						],
						dest: buildFolder + '/custom-config.json',
						filter: 'isFile'
					}
				]
			}
		},
		'merge-i18n': {
			i18n: {
				src: [
					'**/i18n/*.json',
					'!**/examples/**',
					'!**/demo/**'
				],
				dest: buildFolder + '/i18n'
			}
		},
		rollup: {
			options: {
				plugins: [
					terser( {
						compress: {
							warnings: false
						}
					} )
				]
			},
			init: {
				src: 'wikibase/init.mjs',
				dest: 'build/wikibase/init.mjs'
			},
			embedInit: {
				src: 'wikibase/embedInit.mjs',
				dest: 'build/wikibase/embedInit.mjs'
			}
		},
		cssmin: {
			options: {
				debug: true
			}
		},
		filerev: {
			options: {
				encoding: 'utf8',
				algorithm: 'md5',
				length: 20
			},
			release: {
				files: [
					{
						src: [
							buildFolder + '/js/*.js', buildFolder + '/css/*.css'
						]
					}
				]
			}
		},
		usemin: {
			options: {
				blockReplacements: {
					mjs: function ( block ) {
						// eslint-disable-next-line security/detect-non-literal-fs-filename
						const fileContent = fs.readFileSync( buildFolder + '/' + block.dest );
						const hash = crypto.createHash( 'md5' ).update( fileContent ).digest( 'hex' );
						return '<script src="' + block.dest + '?v=' + hash + '" type="module"></script>';
					}
				}
			},
			html: [
				buildFolder + '/index.html', buildFolder + '/embed.html'
			]
		},
		htmlmin: {
			build: {
				options: {
					removeComments: true,
					collapseWhitespace: true
				},
				files: [
					{
						expand: true,
						cwd: buildFolder,
						src: '**/*.html',
						dest: buildFolder
					}
				]
			}
		},
		shell: {
			options: {
				execOptions: {
					shell: '/bin/sh'
				}
			},
			cloneDeploy: { // clone gui deploy to build folder
				command: 'git clone --branch <%= pkg.repository.deploy.branch %>' +
						' --single-branch https://<%= pkg.repository.deploy.gerrit %>/r/<%= pkg.repository.deploy.repo %> ' +
						buildFolder
			},
			commitDeploy: { // get gui commit message and use it for deploy commit
				command: [
					'lastrev=$(git rev-parse HEAD)',
					'message=$(git log -1 --pretty=%B | grep -v Change-Id)',
					'newmessage=$(cat <<END\nMerging from $lastrev:\n\n$message\nEND\n)',
					'cd ' + buildFolder,
					'curl -Lo .git/hooks/commit-msg https://<%= pkg.repository.deploy.gerrit %>/r/tools/hooks/commit-msg',
					'chmod u+x .git/hooks/commit-msg',
					'git add -A', 'git commit -m "$newmessage"',
					'echo "$newmessage"'
				].join( '&&' )
			},
			formatPatchDeploy: { // generate patch file for deploy commit(s)
				command: 'git -C ' + buildFolder + ' format-patch --output-directory .. @{u}'
			}
		}
	} );

	grunt.registerTask( 'configDeploy', 'Creates .git-review in build folder', function () {
		const file = '[gerrit]\nhost=' + pkg.repository.deploy.gerrit + '\n' +
			'port=29418\n' +
			'project=' + pkg.repository.deploy.repo + '.git\n' +
			'defaultbranch=' + pkg.repository.deploy.branch + '\n' +
			'defaultrebase=0\n';

		grunt.file.write( buildFolder + '/.gitreview', file );
	} );

	grunt.registerTask( 'wdio', function () {
		const done = this.async();
		const spawn = require( 'child_process' ).spawn;
		const fs = require( 'node:fs' );

		const serverLog = fs.openSync( './browser-test-server.log', 'a' );
		const serverProcess = spawn( 'node_modules/.bin/serve', {
			stdio: [ process.stdin, serverLog, serverLog ],
			env: Object.assign( { PORT: 8082 }, process.env )
		} );
		serverProcess.on( 'exit', function ( error ) {
			if ( error ) {
				done( false );
			}
			fs.closeSync( serverLog );
		} );

		serverProcess.on( 'error', function ( error ) {
			done( false );
			fs.closeSync( serverLog );
		} );

		const wdioProcess = spawn( 'node_modules/.bin/wdio', [ 'run', 'tests/specs/wdio.conf.cjs' ], {
			stdio: [ process.stdin, process.stdout, process.stderr ],
			env: Object.assign( { MW_SERVER: 'http://localhost:8082', MW_SCRIPT_PATH: '/' }, process.env )
		} );

		wdioProcess.on( 'exit', function ( error ) {
			serverProcess.kill();
			if ( error ) {
				done( false );
			} else {
				done( true );
			}
		} );

		wdioProcess.on( 'error', function ( error ) {
			serverProcess.kill();
			done( false );
		} );

	} );
	grunt.registerTask( 'unit_test', [
		'connect', 'qunit'
	] );
	grunt.registerTask( 'test', [
		'eslint', 'jshint', 'jsonlint', 'banana', 'stylelint', 'unit_test'
	] );
	grunt.registerTask( 'browser_test', [
		'wdio'
	] );
	grunt.registerTask( 'build', [
		'clean', 'create_build'
	] );
	// 'auto_install' ('npm install --production') is dropped: with npm >= 7 it prunes the devDependencies
	// that the build itself needs (grunt-usemin, ...). Run 'npm ci' before building instead.
	grunt.registerTask( 'create_build', [
		'only_build'
	] );
	grunt.registerTask( 'only_build', [
		'less', 'copy', 'useminPrepare', 'concat', 'cssmin', 'uglify', 'filerev', 'rollup', 'usemin', 'htmlmin', 'merge-i18n'
	] );
	grunt.registerTask( 'security', [
		'clean', 'shell:cloneDeploy', 'clean:deploy', 'only_build', 'shell:commitDeploy', 'shell:formatPatchDeploy'
	] );
	grunt.registerTask( 'default', 'test' );
};
