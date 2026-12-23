import { regionId, type Region, type SiteList } from '../types/sitelist';

type Control = {
	id: string;
	title: string;
	selectors: string[];
	blockedPath?: RegExp;
	paths?: string[];
	description?: string;
	inject?: Region['inject'];
};

// Keep IDs stable: existing region preferences are stored under these keys.
// Only match dedicated destinations, never a profile or a search subpage.
const controls: Record<string, Control[]> = {
	instagram: [
		{
			id: 'reels',
			title: 'Reels',
			selectors: ['a[href="/reels/"]', 'a[href="/reels"]', 'nav a[href^="/reels/"]', 'a[href^="/reels/"]:has(svg[aria-label="Reels"])'],
			blockedPath: /^\/reels?(?:\/|$)/,
		},
		{
			id: 'explore-suggestions',
			title: 'Explore suggestions',
			description: 'Hide suggested posts and Reels on Explore. Keep search and profiles available.',
			paths: ['/explore', '/explore/'],
			// Mount outside the hidden tiles so the quote survives grid updates.
			inject: { mode: 'lastChild', selector: 'main > div:has(input)' },
			selectors: [
				'main > div:has(input) > div:not(:has(input)) [role="progressbar"]',
				'main a[href*="/p/"]',
				'main a[href*="/reel/"]',
				'main a[href*="/reels/"]',
				'[role="main"] a[href*="/p/"]',
				'[role="main"] a[href*="/reel/"]',
				'[role="main"] a[href*="/reels/"]',
			],
		},
	],
	facebook: [
		{
			id: 'reels',
			title: 'Reels',
			selectors: [
				'a[href="/reels"]', 'a[href="/reels/"]', 'a[href="/watch/reels/"]',
				// Facebook's Shortcuts list uses an absolute /reel/?s=tab link.
				'li:has(a[href*="facebook.com/reel/?"])',
				'li:has(a[href^="/reel/?"])',
				'a[href*="facebook.com/reel/?"]',
				'a[href^="/reel/?"]',
				'[role="navigation"] a[href^="/reel/"]',
				'[role="feed"] [aria-label="Reels"]:has(a[href^="/reel/"])',
			],
			blockedPath: /^\/(?:watch\/)?reels?(?:\/|$)/,
		},
	],
	youtube: [
		{
			id: 'shorts-button',
			title: 'Shorts',
			selectors: [
				'a[href="/shorts"]', 'a[href="/shorts/"]',
				'ytd-reel-shelf-renderer', 'ytd-rich-shelf-renderer[is-shorts]',
				'ytd-rich-item-renderer:has(a[href^="/shorts/"])',
				'ytd-video-renderer:has(a[href^="/shorts/"])',
				'ytd-compact-video-renderer:has(a[href^="/shorts/"])',
				'ytm-shorts-lockup-view-model',
			],
			blockedPath: /^\/shorts(?:\/|$)/,
		},
	],
};

// Merge only in memory. The cache and upstream metadata stay untouched.
export function applyControls(list: SiteList): SiteList {
	const sites = list.sites.map(site => {
		const additions = controls[site.id];
		if (!Array.isArray(additions)) return site;

		const regions = new Map(site.regions.map(region => [region.id, region]));
		for (const control of additions) {
			const id = regionId(control.id);
			const original = regions.get(id);
			// A path-specific upstream selector must never be widened to every page.
			const shared = !control.paths && original?.paths === '*' ? original.selectors : [];
			const region: Region = {
				id, title: control.title, type: 'remove', paths: control.paths ?? '*',
				linger: !control.paths,
				inject: control.inject,
				description: control.description ?? 'Hide shortcuts and return direct visits to the home page.',
				selectors: [...new Set([...shared, ...control.selectors])],
				default: original?.default ?? true,
			};
			regions.set(id, region);
		}
		return { ...site, regions: [...regions.values()] };
	});
	return { ...list, sites };
}

export function blocksDestination(siteId: string, regionId: string, path: string): boolean {
	const rules = controls[siteId];
	return Array.isArray(rules) && rules.some(rule => rule.id === regionId && rule.blockedPath?.test(path));
}
