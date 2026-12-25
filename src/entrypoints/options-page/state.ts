import { createContext, useContext, createMemo, refresh } from "solid-js";
import type { QuoteList, QuoteListId } from "../../storage/schema";
import { expect, originsForSite } from "../../lib/util";
import type { SiteId, SiteList } from "../../types/sitelist";
import { loadSettingsLock, updateSettingsLock, loadEnabledSites, loadQuoteLists, loadSitelist, loadSiteListOverride, loadAccess, loadSiteListCached } from "../../storage/storage";
import type { Quote } from "../../quote";
import { getBrowser, type Permissions } from "../../lib/webextension";
import { resourceObjReconciled, signalObj, type SignalObj } from "/lib/solid-util";
import { StorageState } from "./state/storage";
import { sendToServiceWorker } from "/messaging/messages";
import { createMediaQuery } from "@solid-primitives/media";

export type EditingState = {
	type: 'existingQuote'
	existingQuoteId: string
} | {
	type: 'newQuote'
} | {
	type: 'quoteListTitle',
	editValue: SignalObj<string>,
	quoteListId: QuoteListId,
};

export type UndoState = {
	type: 'deleteQuote',
	quoteListId: QuoteListId,
	quote: Quote,
} | {
	type: 'deleteQuoteList',
	quoteList: QuoteList,
};

type SiteState = {
	enabled: boolean,
	scriptRegistered: boolean,
	permissionsEnabled: boolean,
};

export type PageId = 'sites' | 'access' | 'quotes' | 'style' | 'about' | 'debug';

const browser = getBrowser();

export class OptionsPageState {
	selectedSiteId = signalObj<SiteId | null>(null);
	selectedQuoteListId = signalObj<QuoteListId | null>(null);
	editing = signalObj<EditingState | null>(null);
	page = signalObj<PageId>('sites');
	undo = signalObj<UndoState | null>(null);
	clock = signalObj<number>(Date.now());

	storage = new StorageState();

	siteListOverride = createMemo(() => loadSiteListOverride({ useServiceWorker: true }));
	siteListCached = createMemo(() => loadSiteListCached({ useServiceWorker: true }));
	access = createMemo(loadAccess);
	activeAccess = createMemo(() => {
		const access = this.access();
		return access && access.until > this.clock.get() ? access : null;
	});
	enabledSites = createMemo(() => loadEnabledSites({ useServiceWorker: true }));
	permissions = createMemo(() => browser.permissions.getAll());
	enabledScripts = createMemo(async () => {
		const scripts = await browser.scripting.getRegisteredContentScripts();
		return scripts.map(script => script.id) as SiteId[];
	});

	siteList = createMemo<SiteList | undefined>(async () => {
		return loadSitelist(false, { useServiceWorker: true });
	});

	quoteLists = resourceObjReconciled(loadQuoteLists);

	isSmallScreen = createMediaQuery('(max-width: 600px)');

	constructor() {
		setInterval(() => this.clock.set(Date.now()), 250);
		browser.storage.onChanged.addListener((changes, area) => {
			if (area !== 'local') return;
			if ('access' in changes) refresh(this.access);
			if ('settingsLock' in changes) refresh(this.settingsLock);
		});
	}

	async reloadSiteList() {
		sendToServiceWorker({ type: 'reloadSiteList' });
		await loadSitelist(true);
		refresh(this.siteList);
	}

	selectedQuoteList = createMemo(() => {
		const qlId = this.selectedQuoteListId.get();
		if (qlId == null) return null;

		const lists = this.quoteLists.get()
		if (lists == null) return null;

		return lists.find(ql => ql.id === qlId);
	});

	withEditingType<T extends NonNullable<EditingState>['type']>(type: T) {
		const editingState = this.editing.get();
		if (editingState == null) return null;
		if (editingState.type !== type) return null;
		return editingState as Extract<NonNullable<EditingState>, { type: T }>;
	}

	async newQuoteList() {
		const id = await this.storage.newQuoteList();
		await this.quoteLists.refetch();
		this.selectedQuoteListId.set(id);
	}

	async requestPermissions(permissions: Permissions): Promise<boolean> {
		const result = await browser.permissions.request(permissions);
		refresh(this.permissions);
		return result;
	}

	async removePermissions(permissions: Permissions) {
		await browser.permissions.remove(permissions);
		refresh(this.permissions);
	}

	siteState(siteId: SiteId): SiteState {
		const enabled = this.enabledSites().includes(siteId) ?? false;
		const scriptRegistered = this.enabledScripts().includes(siteId) ?? false;
		const site = this.siteList()?.sites.find(site => site.id === siteId);

		let permissionsEnabled = true;
		if (site != null) {
			const origins = originsForSite(site);
			for (const origin of origins) {
				if (!this.permissions().origins.includes(origin)) {
					permissionsEnabled = false;
					break;
				}
			}
		}

		return {
			enabled,
			scriptRegistered,
			permissionsEnabled,
		}
	}

	sitesWithInvalidPermissions = createMemo(() => {
		let invalidSites: SiteId[] = [];
		const enabledSites = this.enabledSites() ?? [];

		for (const siteId of enabledSites) {
			const siteState = this.siteState(siteId);
			if (!siteState.permissionsEnabled || !siteState.scriptRegistered) {
				invalidSites.push(siteId);
			}
		}

		return invalidSites;
	});

	allSitePermissionsValid() {
		return this.sitesWithInvalidPermissions().length === 0;
	}

	async fixPermissions() {
		const invalidSites = this.sitesWithInvalidPermissions();

		let origins: string[] = [];

		for (const siteId of invalidSites) {
			const site = this.siteList()?.sites.find(site => site.id === siteId);
			if (site == null) continue;
			origins.push(...originsForSite(site));
		}

		if (await this.requestPermissions({ origins, permissions: [] })) {
			for (const siteId of invalidSites) await browser.runtime.sendMessage({ type: 'enableSite', siteId });
			refresh(this.enabledScripts);
		}
	}

	settingsLock = createMemo(loadSettingsLock);

	// Never queue a switch change. The user must choose it after unlocking.
	async canReduceBlocking() {
		const lock = await loadSettingsLock();
		if (lock === 'unlocked') return true;
		if (lock === 'locked') {
			if (window.confirm('Settings are locked. Request an unlock in 24 hours? This switch will stay unchanged.')) {
				await updateSettingsLock('request');
			}
		} else {
			window.alert(Date.now() >= lock.availableAt
				? 'Select Unlock settings at the top of the page before making this change.'
				: 'Settings stay locked until ' + new Date(lock.availableAt).toLocaleString() + '.');
		}
		return false;
	}

}

export const OptionsPageStateContext = createContext<OptionsPageState>();
export const useOptionsPageState = () => expect(useContext(OptionsPageStateContext));
