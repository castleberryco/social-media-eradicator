import { expect, test } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { version } from '../../package.json';
import { manifestFor } from '../manifest';
import { regionId, siteId, type SiteList } from '../types/sitelist';
import { buildUserscript, safariRules } from './userscript';

test('browser packages share a version and retain their background and signing settings', () => {
	const chrome = manifestFor('chrome');
	const firefox = manifestFor('firefox');
	const safari = manifestFor('safari');
	const worker = 'entrypoints/service-worker/service-worker.js';
	for (const manifest of [chrome, firefox, safari]) expect(manifest.version).toBe(version);
	expect(chrome.background).toEqual({ type: 'module', service_worker: worker });
	expect(firefox.background).toEqual({ type: 'module', persistent: false, scripts: [worker] });
	expect(safari.background).toEqual(firefox.background);
	expect('browser_specific_settings' in chrome).toBe(false);
	expect('browser_specific_settings' in safari).toBe(false);
	expect(firefox).toHaveProperty('browser_specific_settings.gecko.update_url',
		'https://github.com/castleberryco/social-media-eradicator/releases/latest/download/updates.json');
	expect(firefox).toHaveProperty('browser_specific_settings.gecko.id', 'social-media-eradicator@castleberryco');
});

const sample: SiteList = {
	schemaVersion: 1, commit: 'sample', buildTimestamp: '20261223_121000',
	sites: ['instagram', 'facebook', 'youtube'].map(id => ({
		id: siteId(id), title: id, paths: ['/'],
		hosts: ['www.' + id + '.com', 'extra.example', 'web.facebook.com', 'm.facebook.com', 'youtube.com'],
		regions: ['main-feed', 'home-stories', 'feed'].map(key => ({
			id: regionId(key), title: key, type: 'hide', paths: 'inherit', selectors: ['.example-feed'],
		})),
	})),
};

test('missing upstream sites stop a release', () => {
	expect(() => safariRules({ ...sample, sites: [] })).toThrow('facebook');
});

test('Safari script preserves site scope and reacts to in-page navigation', async () => {
	const script = await buildUserscript(sample);
	expect(script.startsWith('// ==UserScript==')).toBe(true);
	expect(script).toContain('// @version ' + version);
	expect(script).not.toContain('extra.example');
	const style = { textContent: '', isConnected: false };
	let redirected = '';
	let tick = () => {};
	const location = { hostname: 'www.instagram.com', pathname: '/', replace: (url: string) => { redirected = url; } };
	const window = { addEventListener() {}, setInterval(fn: () => void) { tick = fn; } };
	Object.assign(window, { top: window });
	const document = { createElement: () => style, documentElement: { appendChild() { style.isConnected = true; } } };
	runInNewContext(script, { window, location, document });
	expect(style.textContent).toContain('.example-feed');
	location.pathname = '/explore/';
	tick();
	expect(style.textContent).toContain('/p/');
	location.pathname = '/direct/inbox/';
	tick();
	expect(style.textContent).not.toContain('/p/');
	expect(redirected).toBe('');
	location.pathname = '/reels/123/';
	tick();
	expect(redirected).toBe('/');
});
