import { useOptionsPageState } from "/entrypoints/options-page/state";

export const QuotesToggle = () => {
	const state = useOptionsPageState();

	return (
		<div>
			<label for="show-quotes-toggle" class="flex cross-center cursor-pointer p-4 hoverable">
				<input type="checkbox" class="toggle" id="show-quotes-toggle" checked={!state.storage.hideQuotes()} onChange={() => state.storage.setHideQuotes(!state.storage.hideQuotes())} />
				<span class="px-2 py-1">Enable quotes</span>
			</label>
			<label class="flex cross-center cursor-pointer p-4 hoverable">
				<input type="checkbox" class="toggle" checked={state.storage.showCustomQuotes()}
					onChange={e => state.storage.setCustomQuotes(e.currentTarget.checked)} />
				<span class="px-2 py-1">Show custom quotes on websites</span>
			</label>
			<p>Off by default. Websites may be able to read displayed quotes. Keep private text in settings.</p>
		</div>
	);
};
