// OAuth 2.0 popup landing page for osm-auth >= 3 (see land.html).
// openstreetmap.org sends a Cross-Origin-Opener-Policy header that severs window.opener,
// so report the result to the Sophox page over a BroadcastChannel instead.
// This is an external script, not an inline one, because the Content Security Policy only allows scripts from 'self'.
const channel = new BroadcastChannel( 'osm-api-auth-complete' );
channel.postMessage( window.location.href );
channel.close();
window.close();
