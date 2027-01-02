import { execFileSync } from 'node:child_process';
import { getCollection, type CollectionEntry } from 'astro:content';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES, CATEGORY_GROUPS, CATEGORY_INFO, type CategoryGroup, type CategoryInfo } from '../consts';
import { latexDelimiters } from './markdown-fixes.mjs';
import { slugOf } from './slug.mjs';

type Entry = CollectionEntry<'posts'>;

/** A post whose title, date and category are always filled in. */
export type Post = Omit<Entry, 'data'> & {
	data: Omit<Entry['data'], 'title' | 'date' | 'category'> & {
		title: string;
		date: Date;
		category: string;
		slug: string;
		/** The old Korean address of a post whose slug was shortened; it redirects to `slug`. */
		legacySlug?: string;
		/** The body's leading `# heading` is the title, so the post page hides that heading. */
		titleFromBody: boolean;
	};
};

/**
 * Invisible control characters (slides paste a vertical tab for a line break) become spaces.
 * XML does not allow them: a single one in a title makes the whole RSS feed unreadable.
 */
const withoutControls = (text: string) => text.replace(/[\u0000-\u001f\u007f]+/g, ' ');

/** `# 제목` on the first line of the body. */
export const leadingTitle = (body: string) => body.trimStart().match(/^#[ \t]+([^\n]+?)[ \t#]*(?:\n|$)/)?.[1];

/**
 * Date of the first commit of this file, following renames, i.e. when it was published.
 * Later moves between folders or renames keep that date.
 * Needs full history in CI (`fetch-depth: 0`).
 */
const publishedAtCache = new Map<string, Date | undefined>();
function publishedAt(filePath: string) {
	if (publishedAtCache.has(filePath)) return publishedAtCache.get(filePath);
	const log = execFileSync('git', ['log', '--follow', '--format=%aI', '--', filePath], {
		encoding: 'utf8',
	}).trim();
	// newest first, so the last line is the first commit
	const first = log.split('\n').at(-1);
	const date = first ? new Date(first) : undefined;
	publishedAtCache.set(filePath, date);
	return date;
}

/**
 * Front matter is optional. Missing values come from the file itself:
 * - category: the folder the file is in (`posts/Study/보안/Security/...` → Security)
 * - date: filename prefix (`2026-09-25-...`), else when it was first committed,
 *   else today for a post that isn't committed yet
 * - title: leading `# heading`, otherwise the filename
 */
function resolve(entry: Entry): Post {
	const parts = entry.id.split('/');
	const file = parts.at(-1)!;
	const folder = parts.length > 1 ? parts.at(-2) : undefined;
	const fileDate = file.match(/^(\d{4}-\d{2}-\d{2})-/)?.[1];
	const { slug, rest, legacy: legacySlug } = slugOf(file);

	const date =
		entry.data.date ?? (fileDate ? new Date(fileDate) : (publishedAt(entry.filePath!) ?? new Date()));
	const category = entry.data.category ?? (folder && (CATEGORIES[folder] ?? folder));
	if (!category) throw new Error(`${entry.filePath}: 카테고리 폴더 안에 넣거나 category를 적어주세요`);

	// `||`, not `??`: the web editor can leave an empty title.
	const heading = leadingTitle(entry.body ?? '');
	const title = withoutControls(entry.data.title || heading || rest).trim();
	// Hide the leading heading when it is the title, so the title isn't shown twice.
	const titleFromBody = heading !== undefined && withoutControls(heading).trim() === title;
	return {
		...entry,
		data: { ...entry.data, title, date, category, slug, legacySlug, titleFromBody },
	};
}

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix a site-relative path with the configured base (none now; the site is at the root). */
export const url = (path: string) => `${base}${path}`;

/**
 * Web editor collections by folder, read from public/admin/config.yml so the two can't drift:
 * each top-level `  - name: …` (or `  - { name: …, … }`) and its `folder:`. The 임시 저장 list
 * (folder `posts`) holds no post folder of its own, so no post maps to it.
 */
const editorCollections = (() => {
	const byFolder = new Map<string, string>();
	let name: string | undefined;
	for (const line of readFileSync('public/admin/config.yml', 'utf8').split('\n')) {
		const start = line.match(/^ {2}- (?:\{ *)?name: *"?([\w-]+)"?/);
		if (start) name = start[1];
		else if (/^ {2}- /.test(line)) name = undefined;
		const folder = line.match(/^ {2}(?:- \{.*?,| {2}) *folder: *"?([^",}\n]+?)"? *(?:[,}]|$)/)?.[1];
		if (name && folder) byFolder.set(folder, name);
	}
	return byFolder;
})();

/** The post open in the web editor (/admin/), or the editor's start page if its folder has no collection. */
export function editorUrl(post: Post) {
	const parts = post.filePath?.split('/') ?? [];
	const file = parts.pop()?.replace(/\.md$/, '');
	const collection = editorCollections.get(parts.join('/'));
	return collection && file
		? url(`/admin/#/collections/${collection}/entries/${encodeURIComponent(file)}`)
		: url('/admin/');
}

/** A new post in the category's folder in the web editor, or the editor's start page if it has no collection. */
export function editorNewPostUrl(category: string) {
	const collection = [...editorCollections].find(([folder]) => {
		const name = folder.split('/').at(-1)!;
		return (CATEGORIES[name] ?? name) === category;
	})?.[1];
	return collection ? url(`/admin/#/collections/${collection}/new`) : url('/admin/');
}

/** URL keys for category and tag pages. */
export const categoryKey = (category: string) => category.toLowerCase().replace(/[\s/]+/g, '-');
export const tagKey = (tag: string) => tag.toLowerCase().replace(/\s+/g, '-');

/**
 * Posts live at /<slug>/, independent of their folder, so regrouping never breaks links.
 * Korean file names get a short slug (src/lib/slug.mjs).
 */
export const postUrl = (post: Post) => url(`/${post.data.slug}/`);

/** Top-level paths used by other pages; a post with one of these slugs would be shadowed. */
export const RESERVED_SLUGS = [
	'about',
	'posts',
	'categories',
	'tags',
	'search',
	'privacy',
	'admin',
	'404',
	'rss.xml',
	'pagefind',
	'_astro',
	'blog', // old /blog/... addresses, redirected by scripts/legacy-redirects.mjs
];

/** The start of the body as plain text, for previews. */
export function excerpt(post: Post, length = 120) {
	let text = latexDelimiters(post.body ?? '');
	if (post.data.titleFromBody) text = text.trimStart().replace(/^#[^\n]*\n?/, '');
	// inline math keeps its TeX, without the $, set aside so the cleanup below leaves its _ and * alone
	// (same rule as src/lib/katex.mjs: no space just inside the $, no digit right after: "$5 … $10" is text)
	const math: string[] = [];
	text = text
		.replace(/```[\s\S]*?```/g, ' ') // code blocks
		.replace(/\$\$[\s\S]*?\$\$/g, ' ') // block math
		.replace(/(?<!\\)\$(?=\S)([^$\n]*?\S)\$(?!\d)/g, (_, tex: string) => `\u0000${math.push(tex) - 1}\u0000`)
		.replace(/\\\$/g, '$') // \$ is a plain dollar sign
		.replace(/^[ \t>]*\|.*$/gm, ' ') // tables
		.replace(/^[ \t>]*#{1,6}[ \t].*$/gm, ' ') // headings
		.replace(/<[^>]+>/g, ' ') // html
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // images
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // links keep their text
		.replace(/^\s{0,3}(?:>[ \t]*|(?:[-*+]|\d+\.)[ \t]+)+/gm, '') // quotes, list markers
		.replace(/[-=]{3,}/g, ' ') // rules, table separators
		.replace(/[`*_~|]/g, '')
		.replace(/\s+/g, ' ')
		.replace(/\u0000(\d+)\u0000/g, (_, i: string) => math[Number(i)])
		.trim();
	text = withoutControls(text);
	return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}

/** Published posts, newest first. */
export async function getPosts() {
	const posts = (await getCollection('posts', ({ data }) => !data.draft)).map(resolve);
	return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Group posts by a key, keeping the first-seen label for display. */
export function groupBy(
	posts: Post[],
	labelsOf: (post: Post) => string[],
	keyOf: (label: string) => string,
) {
	const groups = new Map<string, { label: string; posts: Post[] }>();
	for (const post of posts) {
		for (const label of labelsOf(post)) {
			const key = keyOf(label);
			if (!groups.has(key)) groups.set(key, { label, posts: [] });
			groups.get(key)!.posts.push(post);
		}
	}
	return [...groups.entries()].sort((a, b) => b[1].posts.length - a[1].posts.length);
}

/** Every category in CATEGORIES order (empty ones included), then any others by post count. */
export function groupByCategory(posts: Post[]) {
	const groups = new Map(groupBy(posts, (p) => [p.data.category], categoryKey));
	const listed = Object.values(CATEGORIES).map(
		(label) => [categoryKey(label), groups.get(categoryKey(label)) ?? { label, posts: [] }] as const,
	);
	const listedKeys = new Set(listed.map(([key]) => key));
	return [...listed, ...[...groups].filter(([key]) => !listedKeys.has(key))];
}
/** Icon and description of a category. */
export const categoryInfo = (label: string): CategoryInfo => CATEGORY_INFO[label] ?? { icon: 'folder', description: '' };

/** Where a category is shown: its group, and within it its stream (shown as a subheading), if any. */
export interface Placement {
	group: CategoryGroup;
	stream?: string;
}

/**
 * Placement of every category folder, read from the folders under posts/:
 * posts/<group>/[<stream>/]<category>/, where a category folder is one with no folders inside.
 * A stream folder's name shows with ' · ' for '-' (시스템-네트워크 → 시스템 · 네트워크).
 */
const placements = new Map<string, Placement>();
(function walk(dir: string, trail: string[]) {
	const folders = readdirSync(dir, { withFileTypes: true }).filter(
		(d) => d.isDirectory() && !d.name.startsWith('.') && !(trail.length === 0 && d.name === 'images'),
	);
	if (trail.length && !folders.length) {
		const [top, ...middle] = trail.slice(0, -1);
		const group = CATEGORY_GROUPS.find((g) => g.folder === top)?.key;
		placements.set(CATEGORIES[trail.at(-1)!] ?? trail.at(-1)!, {
			group: group ?? 'study',
			stream: group && middle.length ? middle.join(' / ').replaceAll('-', ' · ') : undefined,
		});
	}
	for (const d of folders) walk(join(dir, d.name), [...trail, d.name]);
})('posts', []);

/** A category with no folder of its own (set with `category:` in a post) goes under Study Notes. */
export const placement = (label: string): Placement => placements.get(label) ?? { group: 'study' };

/**
 * Categories split into CATEGORY_GROUPS (Activity, Study Notes), each in CATEGORIES order.
 * A group with stream folders is further split into streams, in the order their first category
 * comes in CATEGORIES; categories outside any stream come last, under 기타.
 */
export function groupCategories(posts: Post[]) {
	const categories = groupByCategory(posts);
	return CATEGORY_GROUPS.map((group) => {
		const inGroup = categories.filter(([, { label }]) => placement(label).group === group.key);
		const names = [...new Set(inGroup.map(([, { label }]) => placement(label).stream))];
		const streams = names.some(Boolean)
			? [...names.filter(Boolean), undefined]
					.map((stream) => ({
						label: stream ?? '기타',
						categories: inGroup.filter(([, { label }]) => placement(label).stream === stream),
					}))
					.filter((s) => s.categories.length)
			: undefined;
		return { ...group, categories: streams ? streams.flatMap((s) => s.categories) : inGroup, streams };
	});
}

/** Day key (YYYY-MM-DD) in Korean time, matching formatDate. */
export const dayKey = (date: Date) => date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

export const groupByTag = (posts: Post[]) => groupBy(posts, (p) => p.data.tags, tagKey);

export const formatDate = (date: Date) =>
	date.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Seoul' });
