// Post URL from its file name. Shared by src/lib/posts.ts and astro.config.mjs (sitemap filter).
import { createHash } from 'node:crypto';

/**
 * `2026-11-02-윈도우_패스워드_크래킹` → { slug: '2026-11-02-3fa9', legacy: '윈도우_패스워드_크래킹' }
 * `2026-11-09-Data-Link-layer`      → { slug: 'Data-Link-layer' }
 *
 * A Korean (non-ASCII) name would be percent-encoded to ~9 characters per letter when shared,
 * so it gets a short address instead: the date plus 4 characters derived from the name.
 * It stays the same as long as the file name does, wherever the file is moved.
 * `legacy` is the address such a post had before, which now redirects to the new one.
 */
export function slugOf(file) {
	const [, fileDate, rest] = file.match(/^(\d{4}-\d{2}-\d{2})-(.+)$/) ?? [, undefined, file];
	const name = rest.trim().replace(/\s+/g, '-');
	if (/^[\x00-\x7F]*$/.test(name)) return { slug: name, rest };
	const hash = createHash('sha1').update(name).digest('hex');
	const slug = fileDate ? `${fileDate}-${hash.slice(0, 4)}` : hash.slice(0, 8);
	return { slug, rest, legacy: name };
}
