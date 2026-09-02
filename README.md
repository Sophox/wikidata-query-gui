# Wikibase Query Service GUI

This repository contains the GUI for the [Wikidata Query Service](https://query.wikidata.org/).

Please see more details about the service in the [User Manual](https://www.mediawiki.org/wiki/Special:MyLanguage/Wikidata_Query_Service/User_Manual).

## Download & setup

Clone git repo, go into created folder and then pull all dependencies via npm package manager.

```bash
$ git clone https://gitlab.wikimedia.org/repos/wmde/wikidata-query-gui.git gui
$ cd gui
$ npm install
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

The GUI ships a Content Security Policy header from Apache via `production/service-vhost.conf`. It is currently enforcing `Content-Security-Policy` — violations are blocked.

**If you add code that loads a new external resource, update the CSP allowlist in the same change.** Otherwise the browser blocks the resource and the feature does not work.

| Loading | Directive |
| --- | --- |
| `<script src="…">` | `script-src` |
| stylesheet, `<style>` | `style-src` |
| `<img src="…">` | `img-src` |
| font, `@font-face` | `font-src` |
| `fetch()`, `XMLHttpRequest`, WebSocket | `connect-src` |
| `<iframe src="…">` | `frame-src` |
| `<form action="…">` | `form-action` |

Add the origin (e.g. `https://widgets.example.com`) after existing entries in the directive, space-separated. To verify, `curl -I` the running container for the header, and check the browser devtools console for violation reports.

Note that the browser checks every URL in a redirect chain. If a request is allowed but redirects to an origin that is not, the redirect is blocked, so the destination needs an entry too.

Violations from production go to Logstash. Search the `csp` channel and filter on `source.keyword: wdqs-gui` to see only this application.

## Run tests

Run eslint, JSHint, JSCS and QUnit tests.

```bash
$ npm test
```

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
Create a build with bundled and minified files.

```bash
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

## Publish new image version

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
