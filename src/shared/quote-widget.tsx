import { createMemo, createSignal, refresh, Show, type Accessor } from "solid-js"
import { type RequestQuoteResponse, sendToServiceWorker } from "../messaging/messages"
import type { Theme } from "../storage/schema";
import type { SiteId } from "../types/sitelist";
import escapeLogo from "../branding/escape.svg?raw";


const quote = createMemo(async () => {
	return sendToServiceWorker<RequestQuoteResponse>({
		type: 'requestQuote'
	});
})

export const refreshQuote = () => refresh(quote);

const toggleTheme = async (e: { preventDefault: () => void }, siteId: SiteId, theme: Theme) => {
	e.preventDefault();
	await sendToServiceWorker({
		type: 'setSiteTheme',
		siteId,
		theme: theme === 'light' ? 'dark' : 'light',
	})
}

export const QuoteWidget = ({ siteId, theme, widgetStyle }: { siteId: SiteId | null, theme: Accessor<Theme | null>, widgetStyle: Accessor<'contained' | 'transparent'> }) => {
	const [collapsed, setCollapsedLocal] = createSignal(true);

	// Quote must be enabled if it appears in here
	const [enabled, setEnabled] = createSignal(true);

	const nextQuote = async () => {
		await refresh(quote);
		setEnabled(true);
	}

	sendToServiceWorker<boolean>({ type: 'getToolbar' }).then(hidden => setCollapsedLocal(hidden));

	const setCollapsed = (collapsed: boolean) => {
			sendToServiceWorker({ type: 'setToolbar', hidden: collapsed });
			setCollapsedLocal(collapsed);
	}

	const setQuoteEnabled = async (enabled: boolean) => {
			const q = quote();
			if (q == null) return;

			setEnabled(enabled);

			await sendToServiceWorker({
				type: 'setQuoteEnabled',
				quoteListId: q.quoteListId,
				id: q.id,
				enabled,
			});
	}

	const openOptionsPage = () => sendToServiceWorker({ type: 'openOptionsPage' })

	return <aside class="forest" data-theme={theme()} data-style={widgetStyle()} aria-label="Social Media Eradicator">
		<Show when={quote()} fallback={<button onClick={openOptionsPage}>Choose quotes in settings</button>}>
			<button class="forest-menu" aria-label="Quote controls" aria-expanded={collapsed() ? 'false' : 'true'}
				onClick={() => setCollapsed(!collapsed())}>
				<svg width="18" height="6" viewBox="0 0 18 6" fill="currentColor" aria-hidden="true">
					<circle cx="2" cy="3" r="1.8"/><circle cx="9" cy="3" r="1.8"/><circle cx="16" cy="3" r="1.8"/>
				</svg>
			</button>
			<figure aria-live="polite" aria-atomic="true">
				<blockquote dir="auto">{quote()?.text}</blockquote>
				<figcaption dir="auto">{quote()?.author}</figcaption>
			</figure>
			<Show when={!collapsed()}>
				<div class="forest-controls">
					<button onClick={nextQuote}>Next quote →</button>
					<label>
						<input type="checkbox" checked={enabled()} onChange={e => setQuoteEnabled(e.currentTarget.checked)} />
						Show again
					</label>
					<Show when={siteId != null}>
						<button onClick={e => toggleTheme(e, siteId!, theme() ?? 'light')}>
							{theme() === 'dark' ? 'Light mode' : 'Dark mode'}
						</button>
					</Show>
					<button onClick={openOptionsPage}>Settings</button>
				</div>
			</Show>
			<div class="forest-scene">
				<svg viewBox="0 0 600 82" preserveAspectRatio="none" aria-hidden="true">
					<path fill="#7fb59b" opacity=".36" d="M0 48 Q75 4 142 24 T260 50 Q330 49 390 21 T515 23 L600 50V82H0Z"/>
					<path fill="#509677" opacity=".6" d="M0 19 Q64 24 148 54 T327 48 T498 37 L600 60V82H0Z"/>
					<path fill="#328365" d="M0 53 Q62 36 160 64 T375 60 Q457 45 523 26 T600 10V82H0Z"/>
					<path fill="#18533f" d="M280 82 Q366 51 464 54 T600 23V82Z"/>
				</svg>
				<button class="forest-logo" aria-label="Open Social Media Eradicator settings"
					title="Social Media Eradicator settings" onClick={openOptionsPage}>
					<span style={{ 'mask-image': `url("data:image/svg+xml,${encodeURIComponent(escapeLogo)}")` }} />
				</button>
			</div>
		</Show>
	</aside>
}
