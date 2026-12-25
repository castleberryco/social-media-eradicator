import { $ } from 'bun';
import { copyFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { version } from '../../package.json';
import { firefoxId, repository, updateUrl } from '../../src/manifest';

const tag = 'v' + version;
const filename = 'social-media-eradicator-' + version + '.xpi';
const repo = 'github.com/' + repository;

export function updateManifest(xpi: ArrayBuffer, minimum: string) {
	const hash = new Bun.CryptoHasher('sha256').update(xpi).digest('hex');
	return {
		addons: {
			[firefoxId]: {
				updates: [{
					version,
					update_link: `https://${repo}/releases/download/${tag}/${filename}`,
					update_hash: 'sha256:' + hash,
					applications: { gecko: { strict_min_version: minimum } },
				}],
			},
		},
	};
}

// Check credentials, release target and source before consuming a Mozilla version.
export async function releaseTarget(source: string, stage: string) {
	if (!Bun.which('gh')) throw new Error('Install GitHub CLI with brew install gh.');
	const branch = (await $`git branch --show-current`.text()).trim();
	const sha = (await $`git rev-parse HEAD`.text()).trim();
	if (branch !== 'main' || (await $`git status --porcelain`.text()).trim()) {
		throw new Error('Publish from a clean main branch after merging and pushing.');
	}
	const unpacked = resolve(stage, 'review-source');
	await $`unzip -q ${source} -d ${unpacked}`;
	for (const file of ['src', 'package.json', 'bun.lock', 'tsconfig.json', 'declarations.d.ts', 'LICENSE']) {
		await $`diff -qr ${file} ${resolve(unpacked, file)}`;
	}
	const info = await $`gh api --hostname github.com repos/${repository}`.quiet().json();
	if (info.private || !info.permissions?.push || info.full_name !== repository) {
		throw new Error('GitHub needs write access to the public fork. Check gh auth status.');
	}
	const main = await $`gh api --hostname github.com repos/${repository}/commits/main`.quiet().json();
	if (main.sha !== sha) throw new Error('Local HEAD differs from GitHub main. Sync before publishing.');
	const tags = await $`gh api --hostname github.com repos/${repository}/git/matching-refs/tags/${tag}`.quiet().json();
	if (tags.some((item: { ref: string }) => item.ref === 'refs/tags/' + tag)) {
		throw new Error('GitHub already has ' + tag + '. Inspect the release before retrying.');
	}
	return sha;
}

export async function prepareAssets(folder: string, stage: string, unsigned: string) {
	const downloads = (await readdir(folder)).filter(name => name.endsWith('.xpi'));
	if (downloads.length !== 1) throw new Error('Expected one signed XPI in ' + folder);
	const xpi = resolve(stage, filename);
	await copyFile(resolve(folder, downloads[0]!), xpi);
	const signed = resolve(stage, 'signed');
	const expected = resolve(stage, 'expected');
	await $`unzip -q ${xpi} -d ${signed}`;
	await $`unzip -q ${unsigned} -d ${expected}`;
	const manifest = await Bun.file(resolve(signed, 'manifest.json')).json();
	const gecko = manifest.browser_specific_settings?.gecko;
	if (manifest.version !== version || gecko?.id !== firefoxId || gecko.update_url !== updateUrl) {
		throw new Error('The downloaded extension does not match this Firefox release.');
	}
	// Firefox verifies the signature at install. Here we check for its presence
	// and compare all payload files with the exact build sent to Mozilla.
	if (!await Bun.file(resolve(signed, 'META-INF/mozilla.rsa')).exists()) {
		throw new Error('Missing Mozilla signature files.');
	}
	await $`diff -qr -x META-INF ${expected} ${signed}`.quiet();
	const data = updateManifest(await Bun.file(xpi).arrayBuffer(), gecko.strict_min_version);
	const json = resolve(stage, 'updates.json');
	await Bun.write(json, JSON.stringify(data, null, 2) + '\n');
	return { json, xpi };
}

export async function publishAssets(assets: { json: string; xpi: string }, sha: string) {
	// gh uploads both assets to a draft before making the version visible.
	const title = 'Social Media Eradicator ' + version;
	const notes = 'Mozilla-signed Firefox update. Install the XPI once if upgrading from 3.2.0 or earlier. Keep automatic updates enabled in Firefox.';
	await $`gh release create ${tag} ${assets.xpi} ${assets.json} --repo ${repo} --target ${sha} --latest --title ${title} --notes ${notes}`;
	console.log('Published ' + tag + '. Firefox update feed: ' + updateUrl);
}
