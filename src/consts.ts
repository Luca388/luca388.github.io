export const SITE_TITLE = 'Luca';
export const SITE_DESCRIPTION = '개발과 보안 공부 기록';
export const GITHUB_URL = 'https://github.com/Luca388';
/** Name on the home page profile; the photo is the GitHub profile picture (src/assets/avatar.jpg). */
export const AUTHOR = 'Luca';

/**
 * Categories in display order: category folder → name shown on the site.
 * Folders are laid out the way the site shows them:
 *   posts/Activity/<category>/          → Activity
 *   posts/Study/<stream>/<category>/    → Study Notes, under <stream> (`시스템-네트워크` shows as 시스템 · 네트워크)
 * Moving a category folder moves it on the site; post URLs never depend on the folder.
 * Categories are listed even with no posts yet. A folder missing here still works, shown by its folder name.
 * Also add new ones to public/admin/config.yml so the web editor shows them.
 */
export const CATEGORIES: Record<string, string> = {
	개발: '개발',
	'CTF-Wargame': 'CTF/Wargame',
	BugBounty: 'Bug Bounty',
	'블로그-기술문서': '블로그/기술문서',
	'논문-컨퍼런스': '논문/컨퍼런스',
	'공모전-자격증': '공모전/자격증',
	CS: 'CS',
	Language: 'Language',
	Security: 'Security',
	DB: 'DB',
	Algorithm: 'Algorithm',
	Math: 'Math',
	AI: 'AI',
};

/** The two groups categories are shown in, on the home and category pages; `folder` is their folder under posts/. */
export const CATEGORY_GROUPS = [
	{
		key: 'activity',
		folder: 'Activity',
		label: 'Activity',
	},
	{
		key: 'study',
		folder: 'Study',
		label: 'Study Notes',
	},
] as const;

export type CategoryGroup = (typeof CATEGORY_GROUPS)[number]['key'];

export interface CategoryInfo {
	/** Name of an icon in src/components/Icon.astro. */
	icon: string;
	/** Shown on the category page while it has no posts yet. */
	plans?: string[];
}

/** Per category (by display name): icon. Where it is shown comes from its folder. */
export const CATEGORY_INFO: Record<string, CategoryInfo> = {
	개발: {
		icon: 'code',
		plans: ['이 블로그 제작기 (Astro + GitHub Pages)', '보안 도구 · 자동화 스크립트 개발기', '프로젝트 회고'],
	},
	'CTF/Wargame': {
		icon: 'flag',
		plans: ['워게임 (Dreamhack 등) 문제 풀이', 'CTF 대회 참가 후기와 write-up', '분야별 (pwn · rev · web) 풀이 노트'],
	},
	'Bug Bounty': {
		icon: 'bug',
		plans: ['버그바운티 플랫폼과 참여 절차 정리', '공개 허가된 취약점 리포트', '공개된 CVE · 리포트 분석'],
	},
	'블로그/기술문서': {
		icon: 'doc',
		plans: ['공식 문서 읽고 정리하기', '개발 · 보안 도구 사용법'],
	},
	'논문/컨퍼런스': {
		icon: 'book',
		plans: ['보안 학회 (USENIX Security, CCS 등) 논문 요약', '컨퍼런스 발표 정리와 참관 후기'],
	},
	'공모전/자격증': {
		icon: 'award',
		plans: ['자격증 준비 로드맵과 합격 후기', '공모전 · 해커톤 참가 후기'],
	},
	CS: { icon: 'cpu' },
	Security: { icon: 'shield' },
	DB: { icon: 'database' },
	Language: { icon: 'terminal' },
	Algorithm: { icon: 'tree' },
	Math: { icon: 'sigma' },
	AI: {
		icon: 'sparkles',
		plans: ['머신러닝 · 딥러닝 기초 개념', 'LLM 동작 원리와 활용', 'AI 보안 (프롬프트 인젝션 등)'],
	},
};

/** Google AdSense publisher ID (`ca-pub-...`). Ads and the account meta tag are only added when set. */
export const ADSENSE_CLIENT = 'ca-pub-4797272423669740';
