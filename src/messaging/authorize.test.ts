import { expect, test } from 'bun:test';
import type { MessageSender, TabId } from '../lib/webextension';
import { authorize } from './authorize';

const options = 'moz-extension://uuid/entrypoints/options-page/index.html';
const page: MessageSender = {
	id: 'test', frameId: 0, url: 'https://www.instagram.com/explore/',
	tab: { id: 1 as TabId, url: '' },
};
const check = (message: unknown, sender: Partial<MessageSender> = {}) =>
	authorize(message, { ...page, ...sender }, 'test', options);

test('only extension settings can change access or read specific configuration keys', () => {
	const settings = { url: options + '#sites' };
	for (const message of [
		{ type: 'getKey', key: 'enabledSites' }, { type: 'disableSite', siteId: 'facebook' },
		{ type: 'setAccess', target: null }, { type: 'updateSiteList' },
	]) {
		expect(check(message)).toBeFalsy();
		expect(check(message, settings)).toBe(true);
		expect(check(message, { ...settings, id: 'other' })).toBeFalsy();
	}
	expect(check({ type: 'getKey', key: 'quoteLists' }, settings)).toBeFalsy();
	expect(check({ type: 'enableSite', siteId: 'unknown' }, settings)).toBeFalsy();
});

test('page messages require a matching extension, top frame, secure host and valid fields', () => {
	const msg = { type: 'requestSiteDetails', path: '/explore/', token: 12 };
	expect(check(msg)).toBe('instagram');
	for (const sender of [{ id: 'other' }, { frameId: 2 }, { url: 'http://www.instagram.com/' },
		{ url: 'https://example.org/' }, { url: 'invalid' }]) expect(check(msg, sender)).toBeFalsy();
	expect(check({ ...msg, token: -1 })).toBeFalsy();
	expect(check({ type: 'setSiteTheme', siteId: 'facebook', theme: 'dark' })).toBeFalsy();
	expect(check({ type: 'setToolbar', hidden: 'false' })).toBeFalsy();
	expect(check(null)).toBeFalsy();
});
