import { createMemo, createSignal, For, Show, refresh, Loading } from "solid-js";
import { getBrowser } from "/lib/webextension";
import type { Site } from "/types/sitelist";
import { originsForSite } from "/lib/util";
import { SiteConfigPanel } from "./site-configuration";
import { useOptionsPageState } from "../../state";
import { LockedSettingsOverlay, SettingsLockFooter } from "../../lock";
import { Skeleton } from "/shared/components/skeleton";

const browser = getBrowser();

const Site = ({ site }: { site: Site }) => {
	const state = useOptionsPageState();

	async function enableSite(site: Site) {
		const origins = originsForSite(site);

		const permissionAccepted = await state.requestPermissions({ origins, permissions: [] });

		if (!permissionAccepted) {
			return;
		}

		await browser.runtime.sendMessage({
			type: 'enableSite',
			siteId: site.id
		});

		await refresh(state.enabledSites);
		await refresh(state.enabledScripts);
		state.selectedSiteId.set(site.id);
	};

	const disableSite = async (site: Site) => {
		const origins = originsForSite(site);

		await browser.runtime.sendMessage({
			type: 'disableSite',
			siteId: site.id
		});

		await Promise.allSettled([
			state.removePermissions({ origins, permissions: [] }),
			refresh(state.enabledSites),
			refresh(state.enabledScripts),
		]);
		if (isSelected()) state.selectedSiteId.set(null);
	}

	const isSelected = () => state.selectedSiteId.get() === site.id;
	const [pending, setPending] = createSignal(false);
	const [error, setError] = createSignal(false);
	const enabled = () => state.siteState(site.id).enabled;

	async function toggle(event: MouseEvent) {
		event.preventDefault();
		setPending(true);
		setError(false);
		try {
			if (enabled()) await disableSite(site);
			else await enableSite(site);
		} catch {
			setError(true);
		} finally {
			setPending(false);
		}
	}

	return <li>
		<div class="site-row">
			<button class="site-name" aria-expanded={isSelected() ? 'true' : 'false'} disabled={state.settingsLockedDown()}
				onClick={() => state.selectedSiteId.set(isSelected() ? null : site.id)}>
				<span class="chevron" aria-hidden="true" />
				<span>{site.title}<small title={site.hosts.join(', ')}>{site.hosts[0]?.replace(/^www\./, '')}</small></span>
				<Show when={state.sitesWithInvalidPermissions().includes(site.id)}>
					<small>Permission needed</small>
				</Show>
			</button>
			<input type="checkbox" class="toggle" aria-label={`Enable blocking on ${site.title}`}
				disabled={state.settingsLockedDown() || pending()} checked={enabled()} onClick={toggle} />
		</div>
		<Show when={error()}><p role="alert" class="p-4">Couldn’t update {site.title}. Try again.</p></Show>
		<Show when={isSelected()}>
			<Show when={!enabled()}><p class="inactive-note">Blocking is off. Your choices apply when you enable {site.title}.</p></Show>
			<Loading fallback={<Skeleton width="100%" height="100px" />}>
				<SiteConfigPanel site={() => site} />
			</Loading>
		</Show>
	</li>
};

export const SitesTabContent = () => {
	const state = useOptionsPageState();
	const [query, setQuery] = createSignal('');
	const sites = createMemo(() => {
		const term = query().trim().toLowerCase();
		return state.siteList()?.sites.filter(site =>
			[site.title, ...site.hosts].some(name => name.toLowerCase().includes(term))
		);
	});

	return <>
		<div class="site-heading">
			<div>
				<h1>Websites</h1>
				<p>Select a site to choose what to hide.</p>
			</div>
			<label class="search">
				<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
				<input type="search" aria-label="Search sites" placeholder="Search sites" onInput={e => setQuery(e.currentTarget.value)} />
			</label>
		</div>
		<div class="panel">
			<div class="overlay-container">
				<ul class="sites blur-disabled" aria-disabled={state.settingsLockedDown() ? 'true' : 'false'}>
					<For each={sites()} fallback={<li class="p-8 text-center" role="status">No sites found. Try another name or domain.</li>}>
						{site => <Site site={site} />}
					</For>
				</ul>
				<LockedSettingsOverlay />
			</div>
			<SettingsLockFooter />
		</div>
	</>
};
