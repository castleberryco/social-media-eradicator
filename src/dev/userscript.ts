import { applyControls } from '../rules/controls';
import type { SiteList } from '../types/sitelist';
import { version, title } from '../../package.json';

// This is the fixed Safari preset. An upstream change must not silently
// add another website to the script's permissions.
const preset = [
	{ id: 'facebook', hosts: ['www.facebook.com', 'web.facebook.com', 'm.facebook.com'], regions: ['main-feed', 'home-stories', 'reels'] },
	{ id: 'instagram', hosts: ['www.instagram.com'], regions: ['main-feed', 'home-stories', 'reels', 'explore-suggestions'] },
	{ id: 'youtube', hosts: ['www.youtube.com', 'youtube.com'], regions: ['feed', 'shorts-button'] },
];

export function safariRules(list: SiteList) {
	const { sites } = applyControls(list);
	return preset.map(({ id, hosts, regions }) => {
		const site = sites.find(s => s.id === id);
		if (!site || hosts.some(host => !site.hosts.includes(host))) {
			throw new Error(`Check the upstream hosts for ${id} before releasing`);
		}
		const selected = regions.map(key => {
			const region = site.regions.find(r => r.id === key);
			if (!region?.selectors.length) throw new Error(`Missing Safari rule: ${id}/${key}`);
			const paths = region.paths === 'inherit' ? site.paths : region.paths;
			return { id: key, paths, selectors: region.selectors };
		});
		return { id, hosts, regions: selected };
	});
}

export async function buildUserscript(list: SiteList) {
	const rules = safariRules(list);
	const banner = [
		'// ==UserScript==',
		`// @name ${title} — Safari`,
		`// @version ${version}`,
		'// @description Hide home feeds, stories, Explore recommendations, Reels and Shorts.',
		'// @license AGPL-3.0-only',
		...rules.flatMap(site => site.hosts.map(host => `// @match https://${host}/*`)),
		'// @run-at document-start',
		'// @noframes',
		'// @grant none',
		'// ==/UserScript==',
		'// Based on News Feed Eradicator by Jordan West and contributors.',
		'// https://github.com/castleberryco/social-media-eradicator',
	].join('\n');
	const result = await Bun.build({
		entrypoints: [`${import.meta.dir}/userscript-runtime.ts`],
		format: 'iife',
		target: 'browser',
		banner,
		define: { SAFARI_RULES: JSON.stringify(rules) },
	});
	if (!result.success || result.outputs.length !== 1) throw new Error(result.logs.join('\n'));
	return result.outputs[0]!.text();
}
