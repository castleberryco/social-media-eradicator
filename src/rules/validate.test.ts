import { expect, test } from 'bun:test';
import { manifestFor } from '../manifest';
import { hosts, origins, validList } from './validate';

const example = () => ({
	schemaVersion: 1, commit: 'a'.repeat(40), buildTimestamp: '20261223_123456',
	sites: Object.entries(hosts).map(([id, names]) => ({
		id, title: id, hosts: [...names], paths: ['/'],
		regions: [{ id: 'feed', title: 'Feed', type: 'hide', selectors: ['main > .feed'], paths: 'inherit' }],
	})),
});

test('only approved HTTPS hosts are optional in each package', () => {
	expect(origins.length).toBe(17);
	for (const target of ['chrome', 'firefox', 'safari'] as const) {
		const manifest = manifestFor(target);
		expect(manifest.optional_host_permissions).toEqual(origins);
		expect(manifest.permissions).toEqual(['storage', 'scripting', 'alarms']);
		for (const origin of origins) expect(origin).toMatch(/^https:\/\/[a-z.]+\/\*$/);
	}
});

test('reject unsupported rules before bundling or caching', () => {
	expect(validList(example())).toBe(true);
	for (const change of [
		{ hosts: ['unapproved.example'] }, { id: 'unknown' }, { regions: [] },
		{ paths: [{ regexp: 'unreviewed' }] }, { paths: [null] },
	]) {
		const list = example();
		Object.assign(list.sites[0]!, change);
		expect(validList(list)).toBe(false);
	}
	for (const change of [{ selectors: ['.feed {'] }, { inject: { mode: 'unknown' } }, { id: 'constructor' }]) {
		const list = example();
		Object.assign(list.sites[0]!.regions[0]!, change);
		expect(validList(list)).toBe(false);
	}
});
