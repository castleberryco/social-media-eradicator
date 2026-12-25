import packageJson from '../package.json';

export type BrowserTarget = 'chrome' | 'firefox' | 'safari';

export const firefoxId = 'social-media-eradicator@castleberryco';
export const repository = 'castleberryco/social-media-eradicator';
export const updateUrl = `https://github.com/${repository}/releases/latest/download/updates.json`;

const worker = 'entrypoints/service-worker/service-worker.js';
const common = {
	"name": packageJson.title,
	"version": packageJson.version,
	"description": packageJson.description,
	"manifest_version": 3,
	"permissions": ["storage", "scripting"],
	"optional_host_permissions": ["*://*/*"],
	"action": {
		"default_icon": {
			"16": "assets/icons/logo-contrast-16.png",
			"32": "assets/icons/logo-contrast-32.png",
			"64": "assets/icons/logo-contrast-64.png",
		},
		"default_title": packageJson.title
	},
	"options_ui": {
		"page": "entrypoints/options-page/index.html",
		"open_in_tab": true,
	},
	"icons": {
		"16": "assets/icon16.png",
		"32": "assets/icon32.png",
		"48": "assets/icon48.png",
		"64": "assets/icon64.png",
		"128": "assets/icon128.png"
	},
	"web_accessible_resources": [
		{
			"resources": ["sitelist.json", "entrypoints/intercept/intercept.js"],
			"extension_ids": [],
		}
	],
};

export function manifestFor(target: BrowserTarget) {
	if (target === 'chrome') {
		return { ...common, background: { service_worker: worker, type: 'module' } };
	}

	const background = { persistent: false, scripts: [worker], type: 'module' };
	if (target === 'safari') return { ...common, background };

	return {
		...common,
		background,
		options_ui: { ...common.options_ui, browser_style: false },
		browser_specific_settings: {
			gecko: {
				// Keep this ID stable across signed releases of the fork.
				id: firefoxId,
				update_url: updateUrl,
				strict_min_version: '140.0',
				data_collection_permissions: { required: ['none'] },
			},
		},
	};
}
