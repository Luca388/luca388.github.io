// @ts-check
import sitemap from '@astrojs/sitemap';
import { readdirSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { katexPlugin } from './src/lib/katex.mjs';
import { withMarkdownFixes } from './src/lib/markdown-fixes.mjs';
import { slugOf } from './src/lib/slug.mjs';

// Old Korean post addresses only redirect (src/pages/[slug].astro), so they stay out of the sitemap.
const legacyPages = new Set(
	readdirSync('./posts', { recursive: true })
		.filter((path) => path.endsWith('.md'))
		.map((path) => slugOf(path.split('/').at(-1).replace(/\.md$/, '')).legacy)
		.filter(Boolean)
		.map((slug) => `https://luca388.github.io/${encodeURI(slug)}/`),
);

// https://astro.build/config
export default defineConfig({
	site: 'https://luca388.github.io',
	trailingSlash: 'always',
	// The search page has nothing to index until a visitor types, so it stays out too.
	integrations: [
		sitemap({ filter: (page) => !legacyPages.has(page) && page !== 'https://luca388.github.io/search/' }),
	],
	// Fetch a page as soon as its link is hovered or touched, so it opens without a wait.
	prefetch: { prefetchAll: true },
	// No Astro toolbar at the bottom of pages on the local dev server.
	devToolbar: { enabled: false },
	markdown: {
		// LaTeX math: $inline$ and $$block$$ (or \( \) and \[ \]), rendered to HTML at build time
		// (src/lib/katex.mjs). Each post is first passed through src/lib/markdown-fixes.mjs.
		processor: withMarkdownFixes(satteri({ features: { math: true }, mdastPlugins: [katexPlugin] })),
		shikiConfig: {
			themes: { light: 'github-light', dark: 'github-dark' },
		},
	},
});
