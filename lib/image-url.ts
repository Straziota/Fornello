// Supabase Storage serves our illustrations at full size — a 1536x1024 PNG is
// around 3MB. That is fine for a desktop browser and punishing on a phone over
// cellular, which is where most of Fornello gets used.
//
// Supabase's render endpoint resizes on the fly and negotiates WebP from the
// Accept header, taking a 3.1MB hero to roughly 120KB at width 800. We rewrite
// at render time rather than rewriting photo_url in the database: the stored
// URL stays the original, so changing our mind about sizing costs nothing and
// no generated artwork is ever lost behind a lossy derivative.
const OBJECT = '/storage/v1/object/public/';
const RENDER = '/storage/v1/render/image/public/';

/**
 * Returns a resized variant of a Supabase Storage URL.
 *
 * Anything that is not a Supabase public-object URL — a data: URI, an external
 * host, an empty string — is handed back untouched, so this is always safe to
 * wrap around a photo_url of unknown provenance.
 */
export function sized(url: string | null | undefined, width: number, quality = 70): string {
  if (!url) return '';
  if (!url.includes(OBJECT)) return url;
  // Already carries a query string: leave it alone rather than guess how the
  // caller's parameters should merge with ours.
  if (url.includes('?')) return url;
  return `${url.replace(OBJECT, RENDER)}?width=${width}&quality=${quality}`;
}
