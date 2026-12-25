import { authorize } from '../../messaging/authorize';
import { download, origins, validList, validMetadata } from '../../rules/validate';
import { loadHideWidgetToolbar, saveHideWidgetToolbar, loadCustomQuotes, saveAccess } from '/storage/storage';
import { allows, DURATION } from '../../lib/access';
import { blocksDestination } from '../../rules/controls';
import { getBrowser, type MessageSender, type TabId } from '/lib/webextension';
import type { Path, PathList, Region, Site, SiteId, SiteList } from '/types/sitelist';
import type { DesiredRegionState, RequestQuoteResponse, FromServiceWorkerMessage, ToServiceWorkerMessage } from '/messaging/messages';
import { loadEnabledSites, loadHideQuotes, loadQuoteLists, loadRegionHideStyle, loadRegionsForSite, loadSitelist, loadAccess, loadWidgetStyle, migrationPromise, saveQuoteEnabled, saveSiteEnabled, saveSiteListCached, saveThemeForSite } from '/storage/storage';
import { originsForSite } from '/lib/util';
import { BuiltinQuotes, type Quote } from '/quote';
import type { QuoteListId, StorageLocalV2, Theme } from '/storage/schema';
import themeDark from '/themes/dark.css?raw';
import themeLight from '/themes/light.css?raw';
import packageJson from '../../../package.json';

const browser = getBrowser();
for (const area of [browser.storage.local, browser.storage.sync]) {
	area.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' }).catch(() => console.warn('Storage isolation unavailable'));
}

// Serialize alarm cleanup and new grants, including after a worker restart.
const alarm = 'expire-access';
let pending = Promise.resolve();
function reconcileAccess(change?: Extract<ToServiceWorkerMessage, { type: 'setAccess' }>) {
	const run = pending.then(async () => {
		const current = await loadAccess();
		if (change?.target) {
			const { siteId, regionId } = change.target;
			if (current && current.until > Date.now()) return;
			const site = (await loadSitelist()).sites.find(s => s.id === siteId);
			const region = site?.regions.find(r => r.id === regionId);
			if (!region || !(await loadEnabledSites()).includes(siteId)) return;
			const config = await loadRegionsForSite(siteId);
			if (!(config.regionEnabledOverride[regionId] ?? region.default ?? true)) return;
			const until = Date.now() + DURATION;
			await browser.alarms.create(alarm, { when: until });
			await saveAccess({ siteId, regionId, until });
			await notifyTabsOptionsUpdated();
		} else if (!change && current && current.until > Date.now()) {
			await browser.alarms.create(alarm, { when: current.until });
		} else if (current) {
			await saveAccess(null);
			await browser.alarms.clear(alarm);
			await notifyTabsOptionsUpdated();
		}
	});
	pending = run.catch(() => console.warn('Unable to update temporary access'));
	return run;
}
browser.alarms.onAlarm.addListener(event => {
	if (event.name === alarm) void reconcileAccess();
});
void reconcileAccess();
browser.action.onClicked.addListener(() => {
	browser.runtime.openOptionsPage();
});

const sendMessage = (tabId: TabId, message: FromServiceWorkerMessage) => browser.tabs.sendMessage(tabId, message);

browser.runtime.onInstalled.addListener(async (details) => {
	await migrationPromise;
	// Replace persistent registrations from older HTTP-enabled builds.
	await browser.scripting.unregisterContentScripts();
	for (const siteId of await loadEnabledSites()) {
		await enableSite(siteId, false).catch(() => console.warn('Check site permissions in settings'));
	}

	if (details.reason === 'install') {
		browser.runtime.openOptionsPage();
	}
});

const notifyTabsOptionsUpdated = async () => {
	const tabs = await browser.tabs.query({ url: origins });
	await Promise.allSettled(tabs.map(tab => sendMessage(tab.id, { type: 'nfe#optionsUpdated' })));
}

const pathPatternMatches = (path: string, pattern: Path): boolean => {
	if (typeof pattern === 'string') {
		return pattern === path;
	} else if ('regexp' in pattern) {
		return new RegExp(pattern.regexp).test(path);
	}
	return false;
}

const pathInPathList = (path: string, pathlist: PathList): boolean => {
	return pathlist.find(pattern => pathPatternMatches(path, pattern)) != null;
}

const isEnabledPath = (site: Site, region: Region, path: string): boolean => {
	if (region.paths === '*') {
		return true;
	}

	if (region.paths === 'inherit') {
		return pathInPathList(path, site.paths);
	}

	return pathInPathList(path, region.paths);
}

const cssForType = (type: Region['type'], hideStyle: StorageLocalV2['regionHideStyle']): string => {
	switch (type) {
		case 'remove':
			return 'display: none !important;';
		case 'hide':
			switch (hideStyle) {
				case 'blur':
					return 'opacity: 0.1 !important; filter: blur(32px) !important; pointer-events: none !important;';
				case 'hidden':
				default:
					return 'opacity: 0 !important; pointer-events: none !important;';
			}
		case 'dull':
			return 'filter: grayscale(100%) !important';
		default:
			return '';
	}
}

const enableSite = async (siteId: SiteId, save = true) => {
	const siteList = await loadSitelist();
	const site = siteList.sites.find(site => site.id === siteId);
	if (site == null) {
		return false;
	}

	const origins = originsForSite(site);

	const scripts = await browser.scripting.getRegisteredContentScripts();
	if (!scripts.some(s => s.id === site.id)) {
		await browser.scripting.registerContentScripts([{
			id: site.id,
			js: ['/entrypoints/intercept/intercept.js'],
			runAt: 'document_start',
			matches: origins,
			allFrames: false,
		}]);
	}
	if (save) await saveSiteEnabled(site.id, true);
	return true;
}

const requestQuote = async () => {
	if (await loadHideQuotes()) return null;
	const custom = await loadCustomQuotes();
	const quoteLists = await loadQuoteLists();

	const activeQuotes: { quoteListId: QuoteListId, quote: Quote }[] = quoteLists
		.filter(list => !list.disabled && (custom || list.quotes === 'builtin'))
		.map(list => {
			const listQuotes = list.quotes === 'builtin' ? BuiltinQuotes : list.quotes;
			return listQuotes
				.filter(q => !list.disabledQuoteIds.includes(q.id.toString()))
				.map(q => ({ quoteListId: list.id, quote: q }))
		}).flat();

	if (activeQuotes.length === 0) return null;
	const idx = Math.floor(Math.random() * activeQuotes.length);
	const quote = activeQuotes[idx]!;
	const response: RequestQuoteResponse = { quoteListId: quote.quoteListId, ...quote.quote };
	return response;
}

const setSiteTheme = async (siteId: SiteId, theme: Theme | null) => {
	await saveThemeForSite(siteId, theme ?? undefined);
	notifyTabsOptionsUpdated();
}

const requestSiteDetails = async (msg: { path: string, token: number }, sender: MessageSender) => {
	const [siteList, access, hideQuotes, enabledSites] = await Promise.all([
		loadSitelist(),
		loadAccess(),
		loadHideQuotes(),
		loadEnabledSites(),
	]);

	const now = Date.now();

	const url = new URL(sender.url);
	const site = siteList.sites.find(site => site.hosts.includes(url.host));

	if (site != null) {
		const [siteOptions, regionHideStyle, widgetStyle] = await Promise.all([
			loadRegionsForSite(site.id),
			loadRegionHideStyle(),
			loadWidgetStyle(),
		]);

		let regions = site.regions
			.map((region): DesiredRegionState => {
				const selector = region.selectors.join(',');
				const css = `${selector} { ${cssForType(region.type, regionHideStyle)} }`;

				const enabledPath = isEnabledPath(site, region, msg.path);
				const enabled = siteOptions.regionEnabledOverride[region.id] ?? region.default ?? true;

				return { config: region, css, enabled: enabled && !allows(access, site.id, region.id, now) && enabledSites.includes(site.id), active: enabledPath };
			});

		const theme = siteOptions.theme ?? 'light';

		await sendMessage(sender.tab.id, {
			type: 'nfe#siteDetails',
			regions,
			token: msg.token,
			blockedPath: regions.some(region => region.enabled && region.active &&
				blocksDestination(site.id, region.config.id, msg.path)) ? msg.path : null,
			accessUntil: access?.siteId === site.id && access.until > now ? access.until : null,
			siteId: site.id,
			widgetStyle,
			hideQuotes,
			theme: {
				css: theme === 'light' ? themeLight : themeDark,
				id: theme,
			}
		})
	}
}

const updateSitelist = async () => {
	const currentSiteList = await loadSitelist(true);

	const meta = await download(packageJson.nfeConfig.sitelistManifestUrl);
	if (!validMetadata(meta)) return false;
	if (meta.buildTimestamp <= currentSiteList.buildTimestamp) return true;
	const list = await download(packageJson.nfeConfig.sitelistUrl);
	if (!validList(list) || list.commit !== meta.commit || list.buildTimestamp !== meta.buildTimestamp) return false;
	await saveSiteListCached(list);
	await reloadSiteList();
	return true;
}

const reloadSiteList = async () => {
	await loadSitelist(true);
	await notifyTabsOptionsUpdated();
}

const handleMessage = async (msg: ToServiceWorkerMessage, sender: MessageSender) => {
	const source = authorize(msg, sender, browser.runtime.id, browser.runtime.getURL('entrypoints/options-page/index.html'));
	if (!source) return null;
	// Previously enabled tabs still need one final, disabled site configuration.
	if (typeof source === 'string' && msg.type !== 'requestSiteDetails' &&
		!(await loadEnabledSites()).some(id => id === source)) return null;
	switch (msg.type) {
		case 'setAccess':
			return reconcileAccess(msg);
		case 'getToolbar':
			return loadHideWidgetToolbar();
		case 'setToolbar':
			return saveHideWidgetToolbar(msg.hidden);
		case 'requestSiteDetails':
			return requestSiteDetails(msg, sender);
		case 'requestQuote':
			return requestQuote();
		case 'openOptionsPage':
			browser.runtime.openOptionsPage();
			break;
		case 'setQuoteEnabled': {
			const list = (await loadQuoteLists()).find(l => l.id === msg.quoteListId);
			if (!list || (source !== true && (list.disabled || await loadHideQuotes() ||
				(list.quotes !== 'builtin' && !await loadCustomQuotes())))) return null;
			const quotes = list.quotes === 'builtin' ? BuiltinQuotes : list.quotes;
			if (!quotes.some(q => q.id === msg.id)) return null;
			return saveQuoteEnabled(msg.quoteListId, msg.id, msg.enabled);
		}
		case 'notifyOptionsUpdated':
			return notifyTabsOptionsUpdated();
		case 'enableSite': {
			const result = await enableSite(msg.siteId);
			notifyTabsOptionsUpdated();
			return result;
		}
		case 'disableSite':
			if ((await browser.scripting.getRegisteredContentScripts()).some(s => s.id === msg.siteId)) {
				await browser.scripting.unregisterContentScripts({ ids: [msg.siteId] });
			}

			const siteList = await loadSitelist();
			const site = siteList.sites.find(site => site.id === msg.siteId);
			if (site == null) return;

			await saveSiteEnabled(site.id, false);

			await notifyTabsOptionsUpdated();
			return true;
		case 'setSiteTheme':
			return setSiteTheme(msg.siteId, msg.theme);
		case 'updateSiteList':
			return updateSitelist();
		case 'reloadSiteList':
			return reloadSiteList();
		case 'getKey': {
			await migrationPromise;
			const result = await browser.storage.local.get(msg.key);
			if (!Object.keys(result).includes(msg.key)) {
				return { isSet: false };
			}

			return { isSet: true, value: result[msg.key] };
		}
	}
}

browser.runtime.onMessage.addListener((msg: ToServiceWorkerMessage, sender, sendResponse) => {
	handleMessage(msg, sender).then(sendResponse, () => sendResponse(null));
	return true;
});
