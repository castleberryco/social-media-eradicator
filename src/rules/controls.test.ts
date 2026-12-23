import { expect, test } from 'bun:test';
import { regionId, siteId, type SiteList } from '../types/sitelist';
import { applyControls, blocksDestination } from './controls';

const base: SiteList = {
	schemaVersion: 1, commit: 'original', buildTimestamp: '20260101_000000',
	sites: ['facebook', 'instagram', 'youtube', 'other'].map(id => ({
		id: siteId(id), title: id, hosts: [id + '.test'], paths: ['/'],
		regions: [{ id: regionId('feed'), title: 'Feed', type: 'hide', paths: 'inherit', selectors: ['main'] }],
	})),
};

test('a refresh preserves upstream changes without modifying the source or duplicating controls', () => {
	const source = structuredClone(base);
	const merged = applyControls(source);
	expect(merged.sites.map(site => site.regions.length)).toEqual([2, 3, 2, 1]);
	expect(source).toEqual(base);
	expect(applyControls(merged)).toEqual(merged);
	source.sites[0]!.regions[0]!.selectors = ['.updated'];
	expect(applyControls(source).sites[0]!.regions[0]!.selectors).toEqual(['.updated']);
	expect(applyControls({ ...source, sites: [] }).sites).toEqual([]);
});

test('reuse existing keys and global selectors without widening path-specific ones', () => {
	const source = structuredClone(base);
	for (const [index, key] of [[1, 'explore-suggestions'], [2, 'shorts-button']] as const) {
		const site = source.sites[index]!;
		site.regions.push({ id: regionId(key), title: key, selectors: ['.upstream'],
			type: 'remove', default: false, paths: index === 1 ? ['/explore/'] : '*' });
		const matches = applyControls(source).sites[index]!.regions.filter(r => r.id === key);
		expect(matches).toHaveLength(1);
		expect(matches[0]!.default).toBe(false);
		expect(matches[0]!.selectors.includes('.upstream')).toBe(index === 2);
	}
});

test('Explore hides media only on the landing page and never redirects', () => {
	const instagram = applyControls(base).sites.find(site => site.id === 'instagram')!;
	const explore = instagram.regions.find(region => region.id === 'explore-suggestions')!;
	expect(explore.paths).toEqual(['/explore', '/explore/']);
	expect(explore.linger).toBe(false);
	expect(explore.inject?.mode).toBe('lastChild');
	expect(explore.inject?.selector).toBe('main > div:has(input)');
	expect(explore.selectors.some(selector => selector.includes('progressbar'))).toBe(true);
	expect(explore.selectors.some(selector => selector.includes('/reel/'))).toBe(true);
	for (const path of ['/explore', '/explore/', '/explore/search/', '/explore/tags/art/', '/person/']) {
		expect(blocksDestination('instagram', explore.id, path)).toBe(false);
		expect(blocksDestination('instagram', 'reels', path)).toBe(false);
	}
});

const routes = [
	['instagram', 'reels', ['/reels/', '/reels/123/', '/reel/123/']],
	['facebook', 'reels', ['/reel/', '/reel/123', '/reels', '/watch/reels/']],
	['youtube', 'shorts-button', ['/shorts', '/shorts/123']],
] as const;

for (const [site, key, paths] of routes) {
	test(site + ' ' + key + ' only blocks its own destinations', () => {
		for (const path of paths) {
			expect(blocksDestination(site, key, path)).toBe(true);
			expect(blocksDestination(site, 'feed', path)).toBe(false);
		}
		for (const path of ['/', '/direct/inbox/', '/messages/', '/marketplace/', '/profile/reels/',
			'/search/', '/explore/search/', '/explore/tags/art/', '/results', '/watch', '/@name/shorts', '/shortstuff']) {
			expect(blocksDestination(site, key, path)).toBe(false);
		}
	});
}
