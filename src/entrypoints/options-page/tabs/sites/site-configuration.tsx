import { createMemo, For, refresh, Show, type Accessor } from "solid-js";
import type { Region, RegionId, Site, SiteId } from "/types/sitelist";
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
					<RegionToggleButton
						siteId={expect(site()).id}
						region={region}
						refetch={() => refresh(siteRegions)}
						value={() => isRegionActive(region.id)}
					/>
				</li>}
			</For>
		</ul>
	</div>
}

const RegionToggleButton = ({siteId, region, value, refetch}: {
	siteId: SiteId;
	region: Region;
	value: Accessor<boolean | null>;
	refetch: () => void;
}) => {
	const state = useOptionsPageState();

	const toggle = async (event: MouseEvent) => {
		event.preventDefault();
		const enable = !value();
		if (!enable && !await state.canReduceBlocking()) return;
		await setRegionEnabledForSite(siteId, region.id, enable);

		refetch();
		await sendToServiceWorker({
			type: 'notifyOptionsUpdated',
		})
	}

	const id = () => `region-toggle-${region.id}`;

	return <Show when={value() !== null}>
		<label for={id()} class="region flex cross-center cursor-pointer hoverable px-4">
			<input id={id()} type="checkbox" class="toggle" onClick={toggle} checked={expect(value())} />
			<span class="flex-1 px-2 py-1">{region.title}
				<Show when={region.description}><small class="block">{region.description}</small></Show>
			</span>
		</label>
	</Show>
}
