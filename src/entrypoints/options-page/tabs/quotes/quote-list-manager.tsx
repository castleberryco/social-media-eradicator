import { For, Show } from "solid-js";
import { generateId } from "/lib/generate-id";
import { BuiltinQuotes, type Quote } from "/quote";
import type { QuoteList, QuoteListId } from "/storage/schema";
import { saveNewQuoteList, saveQuoteListEnabled } from "/storage/storage";
import { maxCsvBytes, parseQuotes } from '/lib/quote-csv';
import { useOptionsPageState } from "/entrypoints/options-page/state";
import { QuoteListEditor } from "./quote-list";

export const QuoteListManager = () => {
	const state = useOptionsPageState();

	const importFromCsv = async (files: FileList | null) => {
		if (files == null || files.length === 0) {
			return;
		}

		for (const file of files) {
			if (file.size > maxCsvBytes) {
				alert('Choose a CSV file of 1 MB or less.');
				continue;
			}
			let rows: string[][];
			try {
				rows = parseQuotes(await file.text());
			} catch {
				alert('Check CSV formatting. Each file can have up to 5,000 quotes, 32 columns and 4,096 characters per cell.');
				continue;
			}

			let quoteColumn: number | null = null
			let authorColumn: number | null = null
			let hideColumn: number | null = null

			if (rows.length < 1) {
				return;
			}

			const headerRow = rows[0]!;

			for (let col = 0; col < headerRow.length; col += 1) {
				const column = headerRow[col]!.trim().toLowerCase();

				if (column === 'quote' || column === 'text' || column === 'content') {
					quoteColumn = col;
				}

				if (column === 'author' || column === 'source') {
					authorColumn = col;
				}

				if (column === 'hide') {
					hideColumn = col;
				}
			}

			if (quoteColumn == null) {
				alert("Could not find a 'quote' column in the CSV. Also acceptable is 'text' or 'content'.")
				console.error('Missing column header "quote"');
				break;
			}
			if (authorColumn == null) {
				alert("Could not find an 'author' column in the CSV. Also acceptable is 'source'.")
				console.error('Missing column header "author"');
				break;
			}

			let importedQuotes: Quote[] = [];
			let disabledQuoteIds: string[] = [];
			for (let row = 1; row < rows.length; row += 1) {
				const id: string = generateId();

				const text = (rows[row]![quoteColumn] ?? '').trim();
				if (text === '') continue;

				const author = (rows[row]![authorColumn] ?? '').trim();

				if (hideColumn != null) {
					const hide = (rows[row]![hideColumn] ?? '').trim();
					if (hide === 'true') {
						disabledQuoteIds.push(id);
					}
				}

				const quote = { id, text, author };

				importedQuotes.push(quote);
			}

			await saveNewQuoteList({ title: file.name, quotes: importedQuotes, imported: true, disabledQuoteIds });
		}

		state.quoteLists.refetch();
	}

	const showSidePanel = () => state.selectedQuoteList() != null && !state.isSmallScreen();

	return <div class="flex">
		<div class={`space-y-2 py-2 ${showSidePanel() ? 'br-1 mw-xs' : 'flex-1'}`}>
			<div class="px-4 flex cross-center gap-4">
				<h2 class="font-lg font-bold flex-1">Lists</h2>
				<div class="flex gap-2 cross-center">
					<label for="file-import-field" class="buttonlike font-sm tertiary user-select-none">Import CSV</label>
					<input id="file-import-field" type="file" class="none" multiple accept=".csv" onChange={e => importFromCsv(e.currentTarget.files)} />
					<button class={`${state.selectedQuoteListId.get() == null ? 'primary' : 'secondary'} font-sm`} onClick={() => state.newQuoteList()}>+ New</button>
				</div>
			</div>
			<ul>
				<For each={state.quoteLists.get()}>
					{(ql) =>
						<>
							<QuoteListToggle quoteList={ql} />
						</>
					}
				</For>
			</ul>
		</div>
		<Show when={showSidePanel()}>
			<div class="viewport-scroller p-4 flex-1">
				<QuoteListEditor />
			</div>
		</Show>
	</div>
}

const QuoteListToggle = ({ quoteList: ql }: { quoteList: QuoteList }) => {
	const state = useOptionsPageState();

	const onQuoteListToggle = async (e: { preventDefault: () => void }, id: QuoteListId, currentlyEnabled: boolean) => {
		if (!currentlyEnabled) {
			state.selectedQuoteListId.set(id);
			await saveQuoteListEnabled(id, true);
			state.quoteLists.refetch();
			return;
		}

		if (state.selectedQuoteListId.get() !== id) {
			e.preventDefault();
			state.selectedQuoteListId.set(id);
		} else {
			state.selectedQuoteListId.set(null);
			await saveQuoteListEnabled(id, false);
			state.quoteLists.refetch();
		}
	}

	const isSelected = () => state.selectedQuoteListId.get() === ql.id;

	return <>
		<li class={`flex px-4 hoverable`} aria-selected={(state.selectedQuoteListId.get() === ql.id) ? "true" : "false"}>
			<label class="cursor-pointer flex flex-1 cross-center py-2" for={`quotelist-${ql.id}`}>
				<input type="checkbox" class="toggle" checked={!ql.disabled} id={`quotelist-${ql.id}`} onClick={e => onQuoteListToggle(e, ql.id, !ql.disabled)} />
				<span class="px-2">{ql.id === 'builtin' ? 'Built-in quotes' : ql.title} ({ ql.quotes === 'builtin' ? BuiltinQuotes.length : ql.quotes.length })</span>
			</label>
		</li>
		<Show when={state.isSmallScreen() && isSelected()}>
			<li class="p-4 bg-darken-100 bb-1">
				<QuoteListEditor />
			</li>
		</Show>
	</>
}
