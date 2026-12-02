// A script carried in the page's URL fragment: #script=<text, percent-encoded>.
// The fragment never reaches the server, so the script stays on the device,
// and opening the link needs no fetch (the CSP allows none to other origins).

const PREFIX = '#script=';

/** The script carried by a location hash, or null when it carries none. */
export function scriptFromHash(hash) {
  if (!hash || !hash.startsWith(PREFIX)) return null;
  try {
    return decodeURIComponent(hash.slice(PREFIX.length));
  } catch {
    return null; // malformed percent-encoding
  }
}

/** A link to the app at `baseUrl` that opens with `text` as the script. */
export function scriptLink(baseUrl, text) {
  const base = String(baseUrl).split('#')[0];
  return `${base}${PREFIX}${encodeURIComponent(text)}`;
}
