import { hosts } from '../rules/validate';
import type { MessageSender } from '../lib/webextension';
import type { ToServiceWorkerMessage } from './messages';

const knownSite = (id: unknown) => typeof id === 'string' && Object.hasOwn(hosts, id);
const identifier = (id: unknown) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id);

export function authorize(value: unknown, sender: MessageSender, extensionId: string, optionsUrl: string) {
	if (!extensionId || sender.id !== extensionId || !sender.url || !value || typeof value !== 'object') return false;
	const msg = value as ToServiceWorkerMessage;
	const options = sender.url.split(/[?#]/)[0] === optionsUrl;
	let site: string | undefined;
	if (!options) {
		if (sender.frameId !== 0 || !Number.isInteger(sender.tab?.id) || sender.tab.id < 0) return false;
		let url: URL;
		try { url = new URL(sender.url); } catch { return false; }
		if (url.protocol !== 'https:') return false;
		site = Object.keys(hosts).find(id => hosts[id]!.includes(url.host));
		if (!site) return false;
	}
	switch (msg.type) {
		case 'enableSite': case 'disableSite':
			return options && knownSite(msg.siteId);
		case 'setAccess':
			return options && (msg.target === null || (knownSite(msg.target?.siteId) && identifier(msg.target?.regionId)));
		case 'getKey':
			return options && ['enabledSites', 'siteListCached', 'siteListOverride'].includes(msg.key);
		case 'notifyOptionsUpdated': case 'updateSiteList': case 'reloadSiteList':
			return options;
		case 'requestSiteDetails':
			return !options && typeof msg.path === 'string' && msg.path.startsWith('/') && msg.path.length <= 8192 &&
				Number.isSafeInteger(msg.token) && msg.token >= 0 && msg.token < 1000000 ? site : false;
		case 'setSiteTheme':
			return !options && site === msg.siteId && (msg.theme === 'dark' || msg.theme === 'light' || msg.theme === null) ? site : false;
		case 'setQuoteEnabled':
			return identifier(msg.quoteListId) && identifier(msg.id) && typeof msg.enabled === 'boolean' ? options || site : false;
		case 'setToolbar':
			return typeof msg.hidden === 'boolean' ? site : false;
		case 'openOptionsPage': case 'requestQuote': case 'getToolbar':
			return site;
		default:
			return false;
	}
}
