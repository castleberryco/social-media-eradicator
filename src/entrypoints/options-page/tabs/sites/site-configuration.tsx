import { createMemo, For, refresh, Show, type Accessor } from "solid-js";
import type { RegionId, Site, SiteId } from "/types/sitelist";
import { loadRegionsForSite, setRegionEnabledForSite } from "/storage/storage";
import { sendToServiceWorker } from "/messaging/messages";
import { expect } from "/lib/util";
import { useOptionsPageState } from "../../state";

export const SiteConfigPanel = ({ site } : { site: Accessor<Site | null> }) => {
	const siteRegions = createMemo(async () => {
		return loadRegionsForSite(expect(site()).id);
	});

	const isRegionActive = (regionId: RegionId) => {
		const r = siteRegions();
		if (r == null) return null; // Region settings not yet loaded

		const defaultValue = site()!.regions.find(region => region.id === regionId)?.default ?? true;
		return r.regionEnabledOverride[regionId] ?? defaultValue;
	}

	return <div class="regions">
		<div class="flex cross-center gap-2 px-4">
			<h2 class="flex-1 font-sm font-bold">Hide on {expect(site()).title}</h2>
			<a class="font-sm" target="_blank" rel="noopener noreferrer" href={`https://${expect(site()?.hosts[0])}`}>Visit site ↗</a>
		</div>
		<ul>
			<For each={expect(site()).regions}>
				{region => <li>
					<RegionToggleButton siteId={expect(site()).id} regionId={region.id} refetch={() => refresh(siteRegions)} value={() => isRegionActive(region.id)} label={region.title} />
				</li>}
			</For>
		</ul>
	</div>
}

const RegionToggleButton = ({siteId, regionId, label, value, refetch}: { siteId: SiteId, regionId: RegionId, label: string, value: Accessor<boolean | null>, refetch: () => void }) => {
	const state = useOptionsPageState();

	const toggle = async (e: { preventDefault: () => void }) => {
		await setRegionEnabledForSite(siteId, regionId, !value());

		refetch();
		await sendToServiceWorker({
			type: 'notifyOptionsUpdated',
		})
	}

	const id = () => `region-toggle-${regionId}`;

	return <Show when={value() !== null}>
		<label for={id()} class="region flex cross-center cursor-pointer hoverable px-4">
			<input id={id()} type="checkbox" class="toggle" disabled={state.settingsLockedDown()} onClick={toggle} checked={expect(value())} />
			<span class="flex-1 px-2 py-1">{ label }</span>
		</label>
	</Show>
}
