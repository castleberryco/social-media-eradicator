import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { checksums, firefoxPackages } from '../../src/dev/firefox-packages';
import { checkPackages, checkVersion, signArgs } from './publish';

test('block the approved version, repeats and downgrades before signing', () => {
	for (const version of ['3.2.0', '3.1.0', '3.0.9', '3.1.1-beta', '../3.2.0', '03.1.1']) {
		expect(() => checkVersion(version, [])).toThrow();
	}
	expect(() => checkVersion('3.2.1', ['3.2.1'])).toThrow();
	expect(() => checkVersion('3.2.9', ['3.2.10'])).toThrow();
	checkVersion('3.2.10', ['3.2.9', '.DS_Store']);
});

test('sign unlisted with the matching source archive and no credentials in arguments', () => {
	expect(signArgs('extension', 'source.zip', 'output')).toEqual([
		'sign', '--channel', 'unlisted', '--source-dir', 'extension',
		'--upload-source-code', 'source.zip', '--artifacts-dir', 'output',
		'--approval-timeout', '900000',
	]);
});

test('reject changes to either archive after the release check', async () => {
	const dir = await mkdtemp(resolve(tmpdir(), 'firefox-test-'));
	try {
		const files = firefoxPackages(dir, '3.1.1');
		await Bun.write(files.source, 'source');
		await Bun.write(files.unsigned, 'unsigned');
		await Bun.write(files.receipt, JSON.stringify(await checksums(files)));
		await checkPackages(files);
		for (const key of ['source', 'unsigned'] as const) {
			await Bun.write(files[key], 'changed');
			await expect(checkPackages(files)).rejects.toThrow('changed');
			await Bun.write(files[key], key);
		}
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
