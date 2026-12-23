import { manifestFor, type BrowserTarget } from '../manifest';
import { resolve } from 'node:path';
import { watch } from "fs/promises";
import { build } from 'vite';
import { Resvg } from '@resvg/resvg-js';
import solidPlugin from '@solidjs/vite-plugin';
import type { SiteList } from '/types/sitelist';
import packageJson from '../../package.json';

const PROJECT_ROOT = resolve(import.meta.dir, '../..');
const defaultOutput = resolve(PROJECT_ROOT, 'build');

async function buildAll() {
	await buildExtension(defaultOutput, await fetchSiteList(), 'chrome');
}

export async function buildExtension(outDir: string, list: SiteList, target: BrowserTarget) {
	console.log('Bundling site rules', list.commit, list.buildTimestamp);
	const manifest = manifestFor(target);
	await Bun.write(resolve(outDir, 'sitelist.json'), JSON.stringify(list, null, 2));
	for (const input of ['service-worker/service-worker.ts', 'options-page/index.html', 'intercept/intercept.tsx']) {
		const folder = 'entrypoints/' + input.split('/')[0];
		await build({
			root: resolve(PROJECT_ROOT, 'src'),
			plugins: input.endsWith('.ts') ? [] : [solidPlugin()],
			build: {
				outDir,
				emptyOutDir: false, // All three entry points share this folder.
				minify: false,
				rollupOptions: {
					input: '/entrypoints/' + input,
					output: {
						assetFileNames: folder + '/[name].[ext]',
						entryFileNames: folder + '/[name].js',
					},
				},
			},
		});
	}
	await Bun.write(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
	await buildIcons(outDir, manifest);
}

function startServer() {
	const server = Bun.serve({
		port: 4080,
		routes: {
			'/sitelist.json': async () => {
				const siteListJson = await fetchSiteList();
				console.info(siteListJson);

				return new Response(JSON.stringify(siteListJson), {
					headers: {
						'Content-Type': 'application/json'
					}
				});
			}
		}
	})
}

async function watchAll(): Promise<void> {

	await buildAll();

	startServer();

	const watcher = watch(`${PROJECT_ROOT}/src`, {recursive: true});

	console.info('Watching for changes');

	for await (const event of watcher) {
		console.log(`BUILD: Detected ${event.eventType} in ${event.filename}`);

		// Who watches the watcher?
		if (event.filename != null && __filename.endsWith(event.filename)) {
			console.log('Exiting')
			return;
		}

		try {
			await buildAll()
		} catch (error) {
			console.error("Build error", error)
		}
	}
}

if (import.meta.main) {
	if (Bun.argv.includes('--firefox')) {
		// Mozilla reviewers rebuild using the exact rules shipped in this release.
		await buildExtension(defaultOutput, await Bun.file('sitelist.json').json(), 'firefox');
	} else if (Bun.argv.includes('-w') || Bun.argv.includes('--watch')) {
		await watchAll();
	} else {
		await buildAll();
	}
}

export async function fetchSiteList(): Promise<SiteList> {
	const response = await fetch(packageJson.nfeConfig.sitelistUrl);
	if (!response.ok) throw new Error(`Site list download failed (HTTP ${response.status})`);
	const list: SiteList = await response.json();
	if (list.schemaVersion !== 1 || !list.commit || !list.buildTimestamp || !Array.isArray(list.sites) || !list.sites.length) {
		throw new Error('Unexpected site list format');
	}
	return list;
}

async function buildIcons(outDir: string, manifest: ReturnType<typeof manifestFor>): Promise<void> {
	const logo = await Bun.file(`${PROJECT_ROOT}/src/branding/escape.svg`).text();
	const icons = [...Object.entries(manifest.icons), ...Object.entries(manifest.action.default_icon)];

	for (const [size, path] of icons) {
		const image = new Resvg(logo, {
			font: { loadSystemFonts: false },
			fitTo: { mode: 'width', value: Number(size) }
		}).render();
		await Bun.write(resolve(outDir, path), image.asPng());
	}
}
