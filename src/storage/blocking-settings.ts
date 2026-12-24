import { DAY } from '../lib/time';
import { regionId, siteId } from '../types/sitelist';
import type { StorageLocal } from './schema';

export type SettingsLock = 'locked' | 'unlocked' | { availableAt: number };
export type LockAction = 'request' | 'confirm' | 'cancel' | 'lock';

export function changeLock(current: SettingsLock, action: LockAction, now: number): SettingsLock {
	if (current === 'locked' && action === 'request') return { availableAt: now + DAY };
	if (current === 'unlocked' && action === 'lock') return 'locked';
	if (typeof current === 'object') {
		if (action === 'cancel') return 'locked';
		if (action === 'confirm' && now >= current.availableAt) return 'unlocked';
	}
	return current;
}

// Apply this fork's two preferences only when first adopting delayed unlock.
// Store the lock and overrides together so future edits survive restarts.
export function initializeBlockingSettings(stored: Partial<StorageLocal>): Partial<StorageLocal> {
	if (stored.settingsLock != null) return {};
	const siteConfig = { ...stored.siteConfig };
	function setRegion(site: string, region: string, enabled: boolean) {
		const id = siteId(site);
		const existing = siteConfig[id];
		siteConfig[id] = {
			...existing,
			regionEnabledOverride: { ...existing?.regionEnabledOverride, [regionId(region)]: enabled },
		};
	}
	setRegion('facebook', 'groups-feed', false);
	setRegion('instagram', 'explore-suggestions', true);
	const clearExplore = stored.access?.siteId === 'instagram' && stored.access.regionId === 'explore-suggestions';
	return { settingsLock: 'locked', siteConfig, ...(clearExplore ? { access: null } : {}) };
}
