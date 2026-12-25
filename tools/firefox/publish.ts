import { $ } from 'bun';
import { copyFile, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { version } from '../../package.json';
import { checksums, firefoxPackages } from '../../src/dev/firefox-packages';

import { firefoxId as id, updateUrl } from '../../src/manifest';
import { prepareAssets, publishAssets, releaseTarget } from './updates';
const webExt = resolve(import.meta.dir, 'node_modules/web-ext/bin/web-ext.js');

export function checkVersion(value: string, previous: string[]) {
	if (!/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}$/.test(value)) {
		throw new Error('Use a numeric major.minor.patch version in package.json.');
	}
	for (const old of ['3.2.0', ...previous]) {
		if (/^\d+\.\d+\.\d+$/.test(old) && Bun.semver.order(value, old) <= 0) {
			throw new Error('Already approved or attempted ' + old + '. Check Developer Hub before retrying.');
		}
	}
}

export async function checkPackages(files: ReturnType<typeof firefoxPackages>) {
	const expected = await Bun.file(files.receipt).json();
	const actual = await checksums(files);
	if (expected.unsigned !== actual.unsigned || expected.source !== actual.source) {
		throw new Error('Firefox archives changed. Run make release and test again.');
	}
}

async function checkManifest(archive: string) {
	const manifest = await $`unzip -p ${archive} manifest.json`.quiet().json();
	if (manifest.version !== version || manifest.browser_specific_settings?.gecko?.id !== id ||
		manifest.browser_specific_settings.gecko.update_url !== updateUrl) {
		throw new Error('Unexpected Firefox ID, version or update URL in ' + archive);
	}
}

async function keychain(account: string) {
	const result = await $`/usr/bin/security find-generic-password -a ${account} -s social-media-eradicator.amo -w`
		.quiet().nothrow();
	const value = result.text().trim();
	if (result.exitCode || !value) throw new Error('Cannot read Mozilla ' + account + '. Run make setup-firefox.');
	return value;
}

export function signArgs(extension: string, source: string, output: string) {
	return ['sign', '--channel', 'unlisted', '--source-dir', extension,
		'--upload-source-code', source, '--artifacts-dir', output, '--approval-timeout', '900000'];
}

async function runWebExt(stage: string, args: string[], credentials: Record<string, string> = {}) {
	// Do not inherit web-ext config, API endpoint overrides or project .env files.
	const child = Bun.spawn([process.execPath, '--no-env-file', webExt, ...args, '--no-config-discovery', '--no-input'], {
		cwd: stage, env: { HOME: stage, PATH: '/usr/bin:/bin', ...credentials },
		stdout: 'inherit', stderr: 'inherit',
	});
	if (await child.exited !== 0) throw new Error('web-ext ' + args[0] + ' failed.');
}

async function main(mode: string | undefined) {
	if (mode !== 'preview' && mode !== 'publish' && mode !== 'resume') throw new Error('Choose preview, publish or resume.');
	const output = resolve('local/firefox');
	const destination = resolve(output, version);
	if (mode === 'publish') {
		await mkdir(output, { recursive: true });
		checkVersion(version, await readdir(output));
	}

	const release = firefoxPackages(mode === 'resume' ? destination : resolve('dist', version), version);
	if (!await Bun.file(release.receipt).exists()) throw new Error('Missing release checksums in ' + release.receipt);
	const stage = await mkdtemp(resolve(tmpdir(), 'firefox-publish-'));
	try {
		const files = firefoxPackages(stage, version);
		for (const key of ['unsigned', 'source', 'receipt'] as const) {
			await copyFile(release[key], files[key]);
		}
		await checkPackages(files);
		await checkManifest(files.unsigned);
		const extension = resolve(stage, 'extension');
		await $`unzip -q ${files.unsigned} -d ${extension}`;
		await runWebExt(stage, ['lint', '--self-hosted', '--source-dir', extension]);
		console.log(`Firefox ${version} • ${id} • unlisted\n${release.unsigned}\n${release.source}`);
		if (mode === 'preview') {
			console.log('Update feed: ' + updateUrl + '\nPreview complete. No Keychain access or submission.');
			return;
		}

		const sha = await releaseTarget(files.source, stage);
		const action = mode === 'resume' ? 'publish the saved XPI on public GitHub Releases' :
			'submit to Mozilla and publish the signed XPI on public GitHub Releases';
		if (!process.stdin.isTTY || prompt('Type ' + version + ' to ' + action) !== version) {
			throw new Error('Cancelled before publishing.');
		}
		if (mode === 'publish') {
			const credentials = {
				WEB_EXT_API_KEY: await keychain('issuer'),
				WEB_EXT_API_SECRET: await keychain('secret'),
			};
			// Exclusive creation stops concurrent submissions. Retain on timeout or partial upload.
			await mkdir(destination);
			for (const path of Object.values(files)) await $`cp ${path} ${destination}`;
			console.log('If interrupted, check Developer Hub for approval and source upload before retrying.');
			await runWebExt(stage, signArgs(extension, files.source, destination), credentials);
		}
		const assets = await prepareAssets(destination, stage, files.unsigned);
		await publishAssets(assets, sha);
		console.log('Signed installer and archives: ' + destination);
	} finally {
		await rm(stage, { recursive: true, force: true });
	}
}

if (import.meta.main) {
	try {
		await main(process.argv[2]);
	} catch (error) {
		console.error(error instanceof Error ? error.message : 'Firefox publishing failed.');
		process.exitCode = 1;
	}
}
