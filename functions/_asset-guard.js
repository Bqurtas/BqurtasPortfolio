/* Versioned files (…/file.min.css?v=<fingerprint>) are served with a year-long, immutable
   cache. While a release propagates, a page of the new release can reach an edge that still
   runs the old one: the old release answered the new address with its own, older bytes, and
   the CDN kept that wrong copy under the new address for a year. On 2026-12-01 the frame fix
   and the darker labels stayed invisible behind three such copies.

   Each release knows the fingerprints it carries (_asset-versions.js, written by
   scripts/build-assets.mjs). A request whose ?v= is not this release's fingerprint for that
   path still gets the file this release has, but marked no-store, so neither the CDN nor a
   browser keeps it; the next request, answered by the right release, is cached as usual. */
import { ASSET_VERSIONS } from './_asset-versions.js';

/* The edge also keeps a file the way its first visitor asked for it. One request without
   compression left main.js, i18n.js and four more scripts uncompressed for every later visitor of
   that edge, for a year (seen in Erbil on 2026-12-30: 337 KB instead of 116 KB). What goes to such
   a client is not kept by the edge; its own cache follows the file's usual rule. */
export async function guardCompression(url, request, next) {
  if (!url.searchParams.has('v') || !/\.(?:js|css|json|svg)$/i.test(url.pathname)) return null;
  // Cloudflare writes its own Accept-Encoding into the request. What the client sent stands in cf, and
  // nothing stands there for a client that sent none.
  const asked = request.cf ? request.cf.clientAcceptEncoding || '' : request.headers.get('Accept-Encoding') || '';
  if (/\b(?:br|gzip|zstd)\b/i.test(asked)) return null;
  const res = await next();
  const headers = new Headers(res.headers);
  headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export function assetVersionMismatch(url, versions = ASSET_VERSIONS) {
  const v = url.searchParams.get('v');
  if (!v) return false;
  const want = Object.prototype.hasOwnProperty.call(versions, url.pathname) ? versions[url.pathname] : null;
  return typeof want === 'string' && want !== v;
}

/* Returns the uncached response for a mismatched version, or null when the request is a
   normal one and should go through untouched. */
export async function guardAssetVersion(url, next, versions = ASSET_VERSIONS) {
  if (!assetVersionMismatch(url, versions)) return null;
  const res = await next();
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Asset-Version', 'mismatch');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
