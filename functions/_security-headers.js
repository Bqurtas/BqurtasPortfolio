/* Security header values shared by the edge Functions and mirrored in
   preview_site/_headers (tests/security-headers.test.mjs keeps them equal).

   Permissions-Policy: every powerful browser feature the site never uses is off.
   web-share, clipboard-write, fullscreen and autoplay keep their defaults: the
   Share buttons, the copy-link fallback, the video player and the muted opening
   clip use them. interest-cohort is not listed: browsers no longer know it and
   log an "Unrecognized feature" message for it.

   HSTS: two years, subdomains included, eligible for the browser preload list.
   Being ON the list is a separate step the owner takes at hstspreload.org. */
export const PERMISSIONS_POLICY = [
  'accelerometer=()', 'bluetooth=()', 'browsing-topics=()', 'camera=()',
  'display-capture=()', 'geolocation=()', 'gyroscope=()', 'hid=()',
  'idle-detection=()', 'magnetometer=()', 'microphone=()', 'midi=()',
  'payment=()', 'publickey-credentials-get=()', 'serial=()', 'usb=()',
  'xr-spatial-tracking=()'
].join(', ');

export const HSTS = 'max-age=63072000; includeSubDomains; preload';

/* Responses that carry data rather than a page (JSON APIs, generated media):
   never sniffed into another type, never readable by another site as a
   no-cors resource, and never framed. */
export const DATA_SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': HSTS,
  'X-Frame-Options': 'DENY'
});
