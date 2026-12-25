import { $ } from 'bun';
import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { version } from '../../package.json';
import { firefoxId, manifestFor } from '../../src/manifest';
import { prepareAssets } from './updates';

test('release links to the versioned XPI and hashes its exact bytes', async () => {
	const dir = await mkdtemp(resolve(tmpdir(), 'firefox-update-test-'));
	try {
		const payload = resolve(dir, 'payload');
		await mkdir(payload);
		await Bun.write(resolve(payload, 'manifest.json'), JSON.stringify(manifestFor('firefox')));
		const unsigned = resolve(dir, 'unsigned.zip');
		const fixture = resolve(dir, 'fixture.xpi');
		await $`zip -q ${unsigned} manifest.json`.cwd(payload);
		await $`cp ${unsigned} ${fixture}`;
		const stage = async () => mkdtemp(resolve(dir, 'stage-'));
		await expect(prepareAssets(dir, await stage(), unsigned)).rejects.toThrow('signature');

		// Placeholder for the archive layout only. Firefox validates live signatures.
		await Bun.write(resolve(payload, 'META-INF/mozilla.rsa'), 'test fixture');
		await $`zip -q ${fixture} META-INF/mozilla.rsa`.cwd(payload);
		const { json, xpi } = await prepareAssets(dir, await stage(), unsigned);
		const result = await Bun.file(json).json();
		const digest = createHash('sha256').update(await Bun.file(fixture).bytes()).digest('hex');
		expect(result.addons[firefoxId].updates).toEqual([{
			version,
			update_link: `https://github.com/castleberryco/social-media-eradicator/releases/download/v${version}/social-media-eradicator-${version}.xpi`,
			update_hash: 'sha256:' + digest,
			applications: { gecko: { strict_min_version: '140.0' } },
		}]);
		expect(xpi.endsWith('/social-media-eradicator-' + version + '.xpi')).toBe(true);
		await Bun.write(resolve(payload, 'unexpected.js'), 'extra');
		await $`zip -q ${fixture} unexpected.js`.cwd(payload);
		await expect(prepareAssets(dir, await stage(), unsigned)).rejects.toThrow();
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
