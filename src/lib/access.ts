import { MINUTE } from './time';
import type { RegionId, SiteId } from '../types/sitelist';

export const WAIT = 2 * MINUTE;
export const DURATION = 5 * MINUTE;
export const CODE_LENGTH = 100;
export const INTENTION_LENGTH = 20;

export type Access = { siteId: SiteId; regionId: RegionId; until: number };

export function allows(access: Access | null, site: SiteId, region: RegionId, now: number) {
	return access?.siteId === site && access.regionId === region && access.until > now;
}

export function makeCode() {
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
	return Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)),
		n => chars[n % chars.length]).join('');
}

export function validIntention(value: string) {
	return value.trim().replace(/\s+/g, ' ').length >= INTENTION_LENGTH;
}

export function canConfirm(reason: string, code: string, typed: string, started: number | null, now: number) {
	return validIntention(reason) && code.length === CODE_LENGTH && typed === code &&
		started !== null && now - started >= WAIT;
}

export function countdown(ms: number) {
	const seconds = Math.ceil(Math.max(0, ms) / 1000);
	return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
