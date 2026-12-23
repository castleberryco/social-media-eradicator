import { $ } from 'bun';
import { cp, mkdir, mkdtemp, readdir, rename, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { version } from '../../package.json';
import { manifestFor } from '../manifest';
import { buildExtension, fetchSiteList } from './build';
import { buildUserscript } from './userscript';
import { checksums, firefoxPackages } from './firefox-packages';

const scriptName = 'Social-Media-Eradicator.user.js';
const output = resolve('dist', version);

async function archive(folder: string, destination: string) {
	await $`zip -q -X -r ${destination} .`.cwd(folder);
	await $`unzip -tq ${destination}`.quiet();
}

async function sourcePackage(folder: string, extension: string) {
	await mkdir(folder);
	// Package working source (including new files), not a possibly older Git HEAD.
	const files = ['package.json', 'bun.lock', 'tsconfig.json', 'declarations.d.ts', 'LICENSE'];
	for await (const path of new Bun.Glob('src/**/*.{ts,tsx,css,html,svg,md}').scan()) {
		files.push(path);
	}
	for (const file of files) await cp(file, resolve(folder, file));
	await cp(resolve(extension, 'sitelist.json'), resolve(folder, 'sitelist.json'));
	await Bun.write(resolve(folder, 'README.md'), `# Social Media Eradicator ${version} for Firefox

Fork of Jordan West's News Feed Eradicator, licensed under AGPL-3.0-only.
Built with Bun ${Bun.version}. From the extracted source directory, run

    bun install --frozen-lockfile
    bun run src/dev/build.ts --firefox

The contents of build/ are the submitted extension. Vite bundles TypeScript
and SolidJS with JavaScript minification disabled. The included sitelist.json
pins the upstream rules from jordwest/news-feed-eradicator-lists used for
this release. The build needs no further network access after installation.
`);
}

async function verifyFirefox(stage: string, packages: string) {
	const rebuilt = resolve(stage, 'verify-source');
	const submitted = resolve(stage, 'verify-extension');
	await $`unzip -q ${resolve(packages, `firefox-${version}-source.zip`)} -d ${rebuilt}`;
	await $`unzip -q ${resolve(packages, `firefox-${version}-unsigned.zip`)} -d ${submitted}`;
	await $`bun install --frozen-lockfile --offline`.cwd(rebuilt).quiet();
	await $`bun run src/dev/build.ts --firefox`.cwd(rebuilt).quiet();
	await $`diff -qr ${resolve(rebuilt, 'build')} ${submitted}`;
	console.log('Firefox source rebuild matched the unsigned package.');
}

async function release() {
	if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Expected a numeric major.minor.patch version');
	const list = await fetchSiteList();
	const script = await buildUserscript(list);
	await mkdir('dist', { recursive: true });
	const stage = await mkdtemp(resolve('dist', '.release-'));
	try {
		const extension = resolve(stage, 'extension');
		const source = resolve(stage, 'source');
		const packages = resolve(stage, 'packages');
		await mkdir(packages);
		await buildExtension(extension, list, 'chrome');
		await sourcePackage(source, extension);
		await archive(source, resolve(packages, `firefox-${version}-source.zip`));

		// Only the manifest changes between browser packages.
		for (const target of ['chrome', 'firefox', 'safari'] as const) {
			const manifest = manifestFor(target);
			await Bun.write(resolve(extension, 'manifest.json'), JSON.stringify(manifest, null, 2));
			const suffix = target === 'firefox' ? '-unsigned' : '';
			await archive(extension, resolve(packages, `${target}-${version}${suffix}.zip`));
		}
		await verifyFirefox(stage, packages);
		const firefox = firefoxPackages(packages, version);
		await Bun.write(firefox.receipt, JSON.stringify(await checksums(firefox), null, 2));
		await Bun.write(resolve(packages, scriptName), script);

		// Refresh local installs only after all packages pass their integrity checks.
		await mkdir(output, { recursive: true });
		for (const file of await readdir(packages)) {
			await rename(resolve(packages, file), resolve(output, file));
		}
		await Bun.write(resolve(extension, 'manifest.json'), JSON.stringify(manifestFor('chrome'), null, 2));
		await cp(extension, 'build', { recursive: true });
		await mkdir('local/safari', { recursive: true });
		await Bun.write(resolve(stage, scriptName), script);
		await rename(resolve(stage, scriptName), resolve('local/safari', scriptName));
		console.log(`Release ${version} ready in ${output}\nUpdated build/ and local/safari/. Firefox still needs Mozilla signing.`);
	} finally {
		await rm(stage, { recursive: true, force: true });
	}
}

await release();
