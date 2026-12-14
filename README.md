# Sophox GUI (Wikibase Query Service GUI)

This repository contains the GUI of [Sophox](https://sophox.org/), a SPARQL query service for OpenStreetMap data.
It is a fork of the GUI of the [Wikidata Query Service](https://query.wikidata.org/); the upstream project lives at
https://gitlab.wikimedia.org/repos/wmde/wikidata-query-gui (it used to be on Gerrit). Sophox's changes are kept small and
are re-applied on top of upstream's `main` branch from time to time.
See [Sophox configuration and Map Editor](#sophox-configuration-and-map-editor) for what is different.

Please see more details about the service in the [User Manual](https://www.mediawiki.org/wiki/Special:MyLanguage/Wikidata_Query_Service/User_Manual).

## Download & setup

Clone git repo, go into created folder and then pull all dependencies via npm package manager.

```bash
$ git clone https://github.com/sophox/wikidata-query-gui.git gui
$ cd gui
$ npm ci
```

Alternatively, use `npm install`.

```bash
npm install wikidata-query-gui
```

## Configuration
Per default the Wikibase Query Service GUI is configured to be used as a local development test instance. It can be customized by creating a `custom-config.json` in the repository's root dir. This file can be used to override any of the default settings obtained from `default-config.json`.

### Banner Message

The banner message may be configured per site deployment. In order display a banner, add its banner key to the configuration:

```js
{
// ...
  "bannerName": "query-builder",
// ...
}
```

Empty values, falsy values and undefined banner keys will result in the banner not showing.

## Content Security Policy

The built site is served by nginx via `production/nginx.conf` (a `server` block, copied to `/etc/nginx/conf.d/default.conf` of
`nginxinc/nginx-unprivileged` by `docker/gui.Dockerfile` in the Sophox repository). It sends an enforcing `Content-Security-Policy`
header from every location; violations are blocked. The same file serves `.mjs` as `text/javascript` (nginx's mime.types lacks it)
and allows framing only for `/embed.html` (`frame-ancestors *`, `'self'` elsewhere).
The policy lists what Sophox needs and nothing from Wikidata or Wikimedia that it does not call.
`production/service-vhost.conf` is upstream's Wikimedia Apache file; Sophox does not use it.

**If you add code that loads a new external resource, update the CSP allowlist in the same change.** Otherwise the browser blocks the resource and the feature does not work.

| Loading | Directive |
| --- | --- |
| `<script src="…">` | `script-src` (only `'self'`: no inline scripts, which is why `land.html` loads `land.js`) |
| stylesheet, `<style>` | `style-src` |
| `<img src="…">` | `img-src` |
| font, `@font-face` | `font-src` |
| `fetch()`, `XMLHttpRequest`, WebSocket | `connect-src` |
| `<iframe src="…">` | `frame-src` |
| `<form action="…">` | `form-action` |

What Sophox allows, besides its own origin (the page, `/sparql`, `templates.mustache`, the config files):

| Directive | Origin | Used for |
| --- | --- | --- |
| `connect-src` | `https://wiki.openstreetmap.org` | `api.examples` (example queries) and `api.wikibase` (labels and autocompletion) |
| `connect-src` | `https://www.openstreetmap.org` | Map Editor: OAuth 2.0 authorization and token endpoint (`api.osm.baseurl`) |
| `connect-src` | `https://api.openstreetmap.org` | Map Editor: the OSM API, for reading and saving objects (`api.osm.apiurl`) |
| `connect-src` | `https://commons.wikimedia.org` | Map view: Commons `.map` data in the Map view |
| `frame-src` | `https://tinyurl.com` | "Short URL to this query": the shortener runs in an iframe (`api.urlShortener`) |
| `img-src` | `https://tile.openstreetmap.org` | Map and Map Editor tiles (the Map view uses OSM tiles on every host except Wikimedia's) |
| `img-src` | `https://commons.wikimedia.org`, `https://upload.wikimedia.org` | Images in query results (`commons:Special:FilePath` links redirect to `upload.wikimedia.org`) |

Not allowed anymore, compared to upstream: `query.wikidata.org`, `www.wikidata.org`, `www.mediawiki.org`, `en.wikipedia.org`, `meta.wikimedia.org`,
`maps.wikimedia.org` (answers 403 to other sites), `thumb.wikimedia.org` and the Wikimedia CSP report endpoint (Sophox has no `csp` channel).
The Polestar "Graph builder" view is switched off (`disabledResultBrowsers` in `custom-config.json`): its bundle uses `eval`.
When `api.osm.baseurl` and `api.osm.apiurl` in `custom-config.json` point to another OSM server, change both `connect-src` entries in `production/nginx.conf`.
The OSM development server (`https://master.apis.dev.openstreetmap.org`, see `localOverrides`) is only used when the GUI is served from `localhost` or `127.0.0.1`, where this header is not in play;
a staging site that uses it needs it in `connect-src`.

Add the origin (e.g. `https://widgets.example.com`) after existing entries in the directive, space-separated. To verify, `curl -I` the running container for the header, and check the browser devtools console for violation reports.

Note that the browser checks every URL in a redirect chain. If a request is allowed but redirects to an origin that is not, the redirect is blocked, so the destination needs an entry too.

A unit test (`wikibase/tests/queryService/Csp.test.mjs`) checks that the hosts named in `custom-config.json` are allowed by the header.

## Sophox configuration and Map Editor

Sophox settings live in `custom-config.json` (merged over `default-config.json`; upstream does not track this file, the fork does).
It points the GUI at the same-origin `/sparql` endpoint, selects the `qlever` engine (`api.sparql.engine`),
uses the [OSM wiki](https://wiki.openstreetmap.org/) as the Wikibase (labels, autocompletion) and
[Sophox/Example_queries/Raw](https://wiki.openstreetmap.org/wiki/Sophox/Example_queries/Raw) as the examples page,
and turns every Wikidata banner off (`bannerName` is empty, so none of `query-builder`, `graph-split`,
`blazegraph-deprecation` and `qlever-migration` is shown). `api.sparql.dataUpdatedSubject` is the subject whose `schema:dateModified`
feeds the "data updated" badge; `api.sparql.wikiUpdatedSubject` does the same for a second badge, the time of the OSM wiki data items (green within 3 days, yellow within 7).

The Map Editor (`#defaultView:Editor`, code in `wikibase/queryService/ui/resultBrowser/EditorResultBrowser.mjs` and `helper/Editor*.mjs`, popup templates in `templates.mustache`) logs in to OpenStreetMap with OAuth 2.0 (`api.osm.oauth2_client_id`).
`oauth2_redirect_uri` is left unset, so the `land.html` next to the page that is being used is the redirect target.
**Every deployment's `land.html` URL (for example `https://sophox.org/land.html`) must be registered as a redirect URI
in the OSM OAuth2 application**; one application can list several. The application needs the `read_prefs` and `write_api` scopes.

`localOverrides` in `custom-config.json` applies only when served from `localhost`, `127.0.0.1` or `file://`
(the same hosts upstream treats as local). It points the editor at `master.apis.dev.openstreetmap.org`;
replace the `oauth2_client_id` placeholder there with an app registered on that server
(redirect URI `http://127.0.0.1:8080/land.html`).

Other Sophox additions: the OSM and QLever prefixes in `RdfNamespaces.mjs`, local labels for OSM identifiers (`osmt:name`, ...) in `api/Wikibase.mjs`,
iD edit links for OSM objects in `FormatterHelper.mjs`, and the CSP above.

Unit tests: `npx grunt test`. Build: `npm ci && npm run build`. CI: `.github/workflows/test.yml` runs both on GitHub.

## Run tests

Run eslint, JSHint, jsonlint, banana, stylelint and the QUnit tests (headless Chrome via puppeteer).

```bash
$ npx grunt test
```

(`npm test` also runs the Selenium browser tests, which Sophox does not use.)

Autofix eslint errors

```bash
$ npm run grunt eslint -- --fix
```

### Browser tests

It is recommended to use [Fresh](https://www.mediawiki.org/wiki/Fresh) to run the browser tests.

```bash
$ npm run browser_test
```

Running browser tests headlessly inside a container can make debugging difficult. You can record videos of the browser running the tests by executing the following commands inside the fresh container:
```bash
export DISPLAY=:94
/usr/bin/Xvfb "$DISPLAY" -screen 0 1280x1024x24 -ac -nolisten tcp &

npm run browser_test
```

## Debug
Start a test server for local debugging. Do not use it in production. The server starts by default on port 8080 - if port 8080 is in use, another random port will be used to serve the debugging site:

```bash
$ npm start
```

To specific a specific port:

```
$ npx serve -p <PORT_NUMBER>
```

## Build
Create a build with bundled and minified files. Run `npm ci` first: the build no longer runs `grunt-auto-install`, which
(with npm 7+) prunes the devDependencies that the build itself needs.

```bash
$ npm ci
$ npm run build
```

## Local development

Build image locally:
```
DOCKER_BUILDKIT=1 docker build --target production -f .pipeline/blubber.yaml .
```

Run image:
```
docker run -p 8080:8080 <image name>
```

Visit `http://127.0.0.1:8080/`

## Upgrading

A list of out-of-date dependencies can be retrieved with:

```
npm outdated
```

The following libraries must be kept at their current version:
 - `grunt-eslint@24.3.0` - cannot be upgraded further until ESLint is upgraded to version 9 across Mediawiki repos (in particular `eslint-config-wikimedia`). See [T364065](https://phabricator.wikimedia.org/T364065)
 - `downloadjs@1.4.4` - per the comment in `package.json`, this should not be upgraded past the current version until [this git issue](https://github.com/rndme/download/issues/56) is resolved. The issue has been open since 2017 and the library unmaintained since 2018 - replacing the library is probably a better path than waiting for an upgrade.

## Publish new image version (upstream, Wikimedia)

> This section and the next one describe upstream's Wikimedia deployment; they do not apply to Sophox.

To create a new image version merge your change into the main branch.

This triggers the publish-image pipeline. Image is available at `docker-registry.wikimedia.org/repos/wmde/wikidata-query-gui:<timestamp>`


## Deploy in WMF environment (query.wikidata.org)

> [!important]
> This codebase is not automatically deployed by some [CD](https://en.wikipedia.org/wiki/Continuous_deployment) or by [the train](https://wikitech.wikimedia.org/wiki/Deployments/Train).
>
> After merging code and a new image being built, this code must be promptly deployed the WMF environments. ([why?](#why-we-must-deploy-promptly))
>
> If you merge code here it is your responsibility to ensure it is promptly deployed; either by doing it yourself or by finding someone to do it for you.

After the code changes have been merged and new container image version has been published to [Wikimedia registry](https://docker-registry.wikimedia.org/repos/wmde/wikidata-query-gui/tags/), change the version tag passed into the Helm chart used for deployments by making and approving the change in `helmfile.d/services/wikidata-query-gui/values.yaml` in WMF's [deployment-charts](https://gerrit.wikimedia.org/g/operations/deployment-charts).

Once the new deployment chart has been created, change the deployment chart version in use on the deployment server following instructions on https://wikitech.wikimedia.org/wiki/Kubernetes/Deployments. A bit more detailed deployment instructions for another service, that could be used for reference, can be found at https://wikitech.wikimedia.org/wiki/Miscweb#Deploy\_to\_Kubernetes/wikikube.

### Why we must deploy promptly
We don't want to stack up undeployed changes because we might not discover issues with the change until we do a deploy a long time in the future.

This will confuse future deployers (which might be you!) if they find an issue or changes unrelated to code they think they are deploying.

Even if there is only a single change waiting and deploying a long time in the future will likely mean you have forgotten the context of the change making it harder to debug and reason with.

Keeping the [Lead Time for Changes](https://dora.dev/guides/dora-metrics-four-keys/) low has been identified as a key metric to for high performing software teams.


### Usage Metrics
Usage metrics are only emitted when hosted on query.wikidata.org. They are sent to https://wikidata.org/beacon/stats and https://wikidata.org/beacon/statsv .

## Components
### Editor
A [CodeMirror](https://codemirror.net/) based SPARQL editor with code completion (ctrl+space) and tooltips (hover).
```
var editor = new wikibase.queryService.ui.editor.Editor();
editor.fromTextArea( $( '.editor' )[0] );
```
See `examples/editor.html`.

### Example dialog

A dialog that allows browsing of SPARQL examples.
```
new wikibase.queryService.ui.dialog.QueryExampleDialog(  $element, querySamplesApi, callback, previewUrl );
```
See `examples/dialog.html`.

### SPARQL

```
var api = new wikibase.queryService.api.Sparql();
api.query( query ).done( function() {
	var json = JSON.parse( api.getResultAsJson() );

} );
```
See `examples/sparql.html`.
[JSFiddle.net](https://jsfiddle.net/jonaskress/qpuynfz8/)


### Result Views
Views that allow rendering SPARQL results ([see documentation](https://www.wikidata.org/wiki/Special:MyLanguage/Wikidata:SPARQL_query_service/Wikidata_Query_Help/Result_Views)).

```
var api = new wikibase.queryService.api.Sparql();
api.query( query ).done(function() {
	var result = new wikibase.queryService.ui.resultBrowser.CoordinateResultBrowser();
	result.setResult( api.getResultRawData() );
	result.draw( element );
} );
```
See `examples/result.html`.
[JSFiddle.net](https://jsfiddle.net/jonaskress/9dhv0yLp/)

### Release Notes and npm package

Unfortunately there are no releases and the provided code and interfaces are not considered to be stable.
Also the dist/ folder contains a build that may not reflect the current code on master branch.
