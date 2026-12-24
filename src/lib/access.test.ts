import { expect, test } from 'bun:test';
import { allows, canConfirm, countdown, DURATION, makeCode, validIntention, WAIT } from './access';
import { regionId, siteId } from '../types/sitelist';

const reason = 'Find the post my friend shared yesterday.';
const instagram = siteId('instagram');
const reels = regionId('reels');

test('a fresh, case-sensitive code and an intention are both required', () => {
	const code = makeCode();
	expect(code).toHaveLength(100);
	expect(makeCode()).not.toBe(code);
	expect(validIntention('     ')).toBe(false);
	expect(validIntention('I' + ' '.repeat(100) + 'want')).toBe(false);
	expect(canConfirm('', code, code, 0, WAIT)).toBe(false);
	expect(canConfirm(reason, code, code.slice(1), 0, WAIT)).toBe(false);
	expect(canConfirm(reason, code, "!" + code.slice(1), 0, WAIT)).toBe(false);
	expect(canConfirm(reason, '', '', 0, WAIT)).toBe(false);
});

test('wait for two full minutes after transcription, including the last millisecond', () => {
	const code = makeCode();
	expect(WAIT).toBe(120000);
	expect(canConfirm(reason, code, code, null, 200000)).toBe(false);
	expect(canConfirm(reason, code, code, 500, 120499)).toBe(false);
	expect(canConfirm(reason, code, code, 500, 120500)).toBe(true);
	expect(countdown(WAIT)).toBe('2:00');
	expect(countdown(1)).toBe('0:01');
	expect(countdown(-1)).toBe('0:00');
});

test('only one region on one site is available until the five-minute deadline', () => {
	const grant = { siteId: instagram, regionId: reels, until: 1000 + DURATION };
	expect(DURATION).toBe(300000);
	expect(allows(grant, instagram, reels, 300999)).toBe(true);
	expect(allows(grant, instagram, reels, 301000)).toBe(false);
	expect(allows(null, instagram, reels, 1001)).toBe(false);
	expect(allows(grant, siteId('facebook'), reels, 1001)).toBe(false);
	expect(allows(grant, instagram, regionId('explore-suggestions'), 1001)).toBe(false);
});
