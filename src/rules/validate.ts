import type { Manifest, PathList, SiteList } from '../types/sitelist';

// Adding a host or executable pattern requires a reviewed extension release.
export const hosts: Record<string, string[]> = {
	facebook: ['www.facebook.com', 'web.facebook.com', 'm.facebook.com'],
	instagram: ['www.instagram.com'],
	youtube: ['www.youtube.com', 'youtube.com'],
	reddit: ['www.reddit.com', 'old.reddit.com'],
	twitter: ['x.com'],
	linkedin: ['www.linkedin.com'],
	threads: ['www.threads.com'],
	bluesky: ['bsky.app'],
	substack: ['substack.com'],
	github: ['github.com'],
	hackernews: ['news.ycombinator.com'],
	'abc-news-au': ['abc.net.au', 'www.abc.net.au'],
};
export const origins = Object.values(hosts).flat().map(host => 'https://' + host + '/*');
const patterns = ['^/r/[a-zA-Z0-9_-]+/(top/)?$', '^/feed/(foryou|network)/?$', '^/explore(/.*)?$', '/news/[a-zA-Z]+'];
export const maxBytes = 512 * 1024;

export async function download(url: string): Promise<unknown> {
	const response = await fetch(url, { credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
	if (!response.ok || !response.body) throw Error('Rule download failed');
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let size = 0, text = '';
	while (true) {
		const chunk = await reader.read();
		if (chunk.done) break;
		size += chunk.value.length;
		if (size > maxBytes) {
			await reader.cancel();
			throw Error('Rule download too large');
		}
		text += decoder.decode(chunk.value, { stream: true });
	}
	return JSON.parse(text + decoder.decode());
}

export function validMetadata(value: unknown): value is Manifest {
	const m = value as Manifest;
	return typeof m?.commit === 'string' && /^[a-f0-9]{40}$/.test(m.commit) &&
		typeof m.buildTimestamp === 'string' && /^\d{8}_\d{6}$/.test(m.buildTimestamp);
}

const text = (s: unknown): s is string => typeof s === 'string' && !!s.trim() && s.length <= 1024;
const selector = (s: string) => text(s) && !/[{};@\\\x00-\x1f]/.test(s) && !s.includes('/*');
const paths = (p: PathList) => Array.isArray(p) && p.length <= 100 &&
	p.every(v => typeof v === 'string' ? text(v) && v.startsWith('/') : patterns.includes(v?.regexp));

export function validList(value: unknown): value is SiteList {
	const list = value as SiteList;
	if (!validMetadata(list) || list.schemaVersion !== 1 || !Array.isArray(list.sites) ||
		list.sites.length !== Object.keys(hosts).length || JSON.stringify(list).length > maxBytes) return false;
	const seen = new Set<string>();
	return list.sites.every(site => {
		if (!text(site?.id) || !Object.hasOwn(hosts, site.id) || seen.has(site.id)) return false;
		seen.add(site.id);
		const approved = hosts[site.id]!;
		if (!Array.isArray(site.hosts) || site.hosts.length !== approved.length ||
			!approved.every(h => site.hosts.includes(h)) || !text(site.title) || !paths(site.paths) ||
			!Array.isArray(site.regions) || !site.regions.length || site.regions.length > 100) return false;
		const ids = new Set<string>();
		return site.regions.every(r => {
			if (!text(r?.id) || !/^[a-z][a-z0-9-]{0,79}$/.test(r.id) || r.id in Object.prototype || ids.has(r.id)) return false;
			ids.add(r.id);
			const i = r.inject;
			return text(r.title) && (r.description === undefined || text(r.description)) &&
				[r.default, r.linger].every(v => v === undefined || typeof v === 'boolean') &&
				['hide', 'remove', 'dull'].includes(r.type) &&
				(r.paths === '*' || r.paths === 'inherit' || paths(r.paths)) &&
				Array.isArray(r.selectors) && r.selectors.length > 0 && r.selectors.length <= 100 && r.selectors.every(selector) &&
				(i === undefined || (['firstChild', 'lastChild', 'before', 'after', 'overlay', 'overlay-fixed'].includes(i?.mode) &&
					(i.selector === undefined || selector(i.selector)) &&
					(i.overlayZIndex === undefined || Number.isSafeInteger(i.overlayZIndex))));
		});
	});
}
