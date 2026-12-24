import { expect, test } from 'bun:test';
import { changeLock, initializeBlockingSettings } from './blocking-settings';
import { regionId, siteId } from '../types/sitelist';
import type { StorageLocal } from './schema';

test('24 hours from request, with a separate confirmation and manual relock', () => {
	const now = Date.UTC(2026, 11, 23, 23, 59);
	const tomorrow = now + 86_400_000;
	const pending = changeLock('locked', 'request', now);
	expect(pending).toEqual({ availableAt: tomorrow });
	expect(changeLock(pending, 'request', now + 5000)).toEqual(pending);
	expect(changeLock(pending, 'confirm', tomorrow - 1)).toEqual(pending);
	expect(changeLock(pending, 'confirm', tomorrow)).toBe('unlocked');
	expect(changeLock('unlocked', 'request', tomorrow)).toBe('unlocked');
	expect(changeLock('unlocked', 'lock', tomorrow)).toBe('locked');
	expect(changeLock(pending, 'cancel', tomorrow)).toBe('locked');
	expect(changeLock('locked', 'confirm', tomorrow)).toBe('locked');
});

test('apply personal feed preferences once, preserving other choices and later edits', () => {
	const fb = siteId('facebook'), ig = siteId('instagram');
	const groups = regionId('groups-feed'), explore = regionId('explore-suggestions');
	const stories = regionId('home-stories');
	const existing: Partial<StorageLocal> = {
		siteConfig: {
			[fb]: { theme: 'dark', regionEnabledOverride: { [groups]: true, [stories]: false } },
			[ig]: { regionEnabledOverride: { [explore]: false } },
		},
		access: { siteId: ig, regionId: explore, until: Date.now() + 1000 },
	};
	const changed = initializeBlockingSettings(existing);
	expect(changed.access).toBeNull();
	expect(changed.siteConfig?.[fb]).toEqual({
		theme: 'dark', regionEnabledOverride: { [groups]: false, [stories]: false },
	});
	expect(changed.siteConfig?.[ig]?.regionEnabledOverride[explore]).toBe(true);
	expect(initializeBlockingSettings({ ...existing, settingsLock: 'locked' })).toEqual({});
	expect(initializeBlockingSettings({}).siteConfig?.[fb]?.regionEnabledOverride[groups]).toBe(false);
});
