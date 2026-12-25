import { refresh, Show } from "solid-js"
import { validList, maxBytes } from '/rules/validate';
import { versionText } from "/lib/util";
import { saveSiteListOverride } from "/storage/storage";
import type { SiteList } from "/types/sitelist";
import { useOptionsPageState } from "../../state";
import { sendToServiceWorker } from "/messaging/messages";

export const DebugTabContent = () => {
	const state = useOptionsPageState();

	let fileInput: HTMLInputElement | undefined;

	const onFileSelected = async (e: Event & { currentTarget: HTMLInputElement }) => {
		const input = e.currentTarget;
		const file = input.files?.[0];
		if (file == null) return;

		try {
			if (!await state.canReduceBlocking()) return;
			if (file.size > maxBytes) throw Error('File too large');
			const siteList = JSON.parse(await file.text()) as SiteList;
			if (!validList(siteList)) throw Error('Unapproved rules');
			await saveSiteListOverride(siteList);
		} catch {
			alert('Invalid or unsupported site list. Existing rules were kept.');
		} finally {
			input.value = '';
		}

		refresh(state.siteListOverride);

		state.reloadSiteList();
	};

	const onSiteListUpdateClick = async () => {
		if (!await sendToServiceWorker({ type: 'updateSiteList' })) alert('Could not verify the update. Existing rules were kept.');

		refresh(state.siteListCached);

		state.reloadSiteList()
	}

	const clearOverride = async () => {
		if (!await state.canReduceBlocking()) return;
		await saveSiteListOverride(undefined);

		refresh(state.siteListOverride);

		state.reloadSiteList();
	};

	return <div class="p-4 space-y-2">
		<div>
			Version: {versionText(state.siteList())}
		</div>

		<div class="flex cross-center">
			<h3 class="flex-1 font-bold font-lg">
				Custom sitelist: {state.siteListOverride() != null ? state.siteListOverride()?.buildTimestamp : 'not set'}
			</h3>
			<input
				ref={fileInput}
				type="file"
				accept="application/json,.json"
				style={{ display: "none" }}
				onChange={onFileSelected}
			/>
			<Show when={state.siteListOverride() != null}>
				<button class="primary" onClick={clearOverride}>Clear</button>
			</Show>
			<Show when={state.siteListOverride() == null}>
				<button
					class="primary"
					onClick={() => fileInput?.click()}
				>
					Load custom sitelist
				</button>
			</Show>
		</div>

		<div class="flex cross-center">
			<h3 class="flex-1 font-bold font-lg">
				Sitelist: {state.siteListCached()?.buildTimestamp}
			</h3>

			<button
				class="primary"
				onClick={onSiteListUpdateClick}
			>
				Update sitelist
			</button>
		</div>
	</div>
}
