import { createMemo, createSignal, For, Show } from 'solid-js';
import { useOptionsPageState } from './state';
import { challenge } from './challenge';
import { countdown, DURATION } from '../../lib/access';
import { loadRegionsForSite, saveAccess } from '../../storage/storage';
import { sendToServiceWorker } from '../../messaging/messages';

async function endAccess() {
	await saveAccess(null);
	await sendToServiceWorker({ type: 'notifyOptionsUpdated' });
}

export const AccessStatus = () => {
	const state = useOptionsPageState();
	return <Show when={state.activeAccess()}>
		<button class="tertiary" onClick={endAccess}>
			End access · {countdown((state.activeAccess()?.until ?? 0) - state.clock.get())}
		</button>
	</Show>;
};

export const AccessTab = () => {
	const state = useOptionsPageState();
	const [selection, select] = createSignal('');
	const choices = createMemo(async () => {
		const enabled = state.enabledSites();
		const sites = state.siteList()?.sites.filter(site => enabled.includes(site.id)) ?? [];
		const groups = await Promise.all(sites.map(async site => {
			const config = await loadRegionsForSite(site.id);
			return site.regions.filter(r => config.regionEnabledOverride[r.id] ?? r.default ?? true)
				.map(r => ({ siteId: site.id, regionId: r.id, title: site.title + ' · ' + r.title }));
		}));
		return groups.flat();
	});
	const selected = () => choices()[Number(selection())];
	const activeTitle = () => choices().find(choice => choice.siteId === state.activeAccess()?.siteId &&
		choice.regionId === state.activeAccess()?.regionId)?.title;
	async function request() {
		const target = selected();
		if (!selection() || !target || state.activeAccess()) return;
		if (!await challenge('Allow ' + target.title + ' for five minutes?', 'Allow for 5 minutes')) return;
		if (state.activeAccess()) return;
		await saveAccess({ siteId: target.siteId, regionId: target.regionId, until: Date.now() + DURATION });
		await sendToServiceWorker({ type: 'notifyOptionsUpdated' });
		select('');
	}

	return <section class="access">
		<Show when={state.activeAccess()}>
			<h2>{activeTitle() ?? 'Temporary access'}</h2>
			<p>Blocking resumes automatically when the timer ends. You can close this tab.</p>
		</Show>
		<Show when={!state.activeAccess()}>
			<h2>Five minutes for one feature</h2>
			<p>Everything else stays blocked. You’ll write an intention, type a code by hand and wait two minutes. Access starts only after you confirm.</p>
			<Show when={choices().length} fallback={<p>Enable a feature in Websites to use temporary access.</p>}>
				<label for="feature">Blocked feature</label>
				<select id="feature" onChange={e => select(e.currentTarget.value)}>
					<option value="">Choose a feature</option>
					<For each={choices()}>{(choice, index) => <option value={String(index())}>{choice.title}</option>}</For>
				</select>
				<button class="primary" disabled={!selection()} onClick={request}>Request access</button>
			</Show>
		</Show>
	</section>;
};
