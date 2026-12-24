import { render } from "@solidjs/web";
import h from "@solidjs/h";
import { Loading, Show, For } from "solid-js";

import { OptionsPageState, OptionsPageStateContext, useOptionsPageState, type PageId } from "./state";
import { SettingsLock } from "./lock";
import { AccessStatus, AccessTab } from "./access";
import { SitesTabContent } from "./tabs/sites";
import { Undo } from "./undo";
import { QuotesTabContent } from "./tabs/quotes";
import { AboutTabContent } from "./tabs/about";
import { DebugTabContent } from "./tabs/debug";
import { StyleTabContent } from "./tabs/style";
import { versionText } from "/lib/util";
import { Skeleton } from "/shared/components/skeleton";

const pages = {
	sites: { title: 'Websites', icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h18 M12 3c-5 5-5 13 0 18 5-5 5-13 0-18' },
	access: { title: 'Access', icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2' },
	quotes: { title: 'Quotes', icon: 'M4 6h6v7l-4 5H4l3-6H4z M14 6h6v7l-4 5h-2l3-6h-3z' },
	style: { title: 'Appearance', icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 3v18 M15 4v16 M18 6v12' },
	about: { title: 'About', icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 8v.1' },
	debug: { title: 'Debug', icon: 'M8 6l-6 6 6 6 M16 6l6 6-6 6' }
};

const Navigation = () => {
	const state = useOptionsPageState();
	return <nav aria-label="Settings">
		<For each={Object.keys(pages) as PageId[]}>
			{id => <Show when={id !== 'debug' || state.page.get() === id}>
				<button aria-current={state.page.get() === id ? 'page' : undefined} onClick={() => state.page.set(id)}>
					<svg aria-hidden="true" viewBox="0 0 24 24"><path d={pages[id].icon} /></svg>
					{pages[id].title}
				</button>
			</Show>}
		</For>
	</nav>
};

const OptionsPage = () => {
	const state = new OptionsPageState();
	return <OptionsPageStateContext value={state}>
		<div class="settings">
			<header>
				<div class="brand">Social Media Eradicator</div>
				<Loading fallback={<Skeleton width="160px" height="42px" />}><div class="settings-actions">
					<AccessStatus />
					<SettingsLock />
				</div></Loading>
			</header>
			<Undo />
			<Loading>
				<Show when={!state.allSitePermissionsValid()}>
					<div role="alert" class="flex p-4 card gap-2 cross-center">
						<p class="flex-1">Some sites need permission before blocking can start.</p>
						<button class="primary" onClick={() => state.fixPermissions()}>Fix permissions</button>
					</div>
				</Show>
			</Loading>
			<div class="workspace">
				<Navigation />
				<main>
					<Loading fallback={<Skeleton width="100%" height="400px" />}>
						<Show when={state.page.get() === 'sites'}><SitesTabContent /></Show>
						<Show when={state.page.get() !== 'sites'}>
							<h1>{pages[state.page.get()].title}</h1>
							<div class="panel">
								<Show when={state.page.get() === 'access'}><AccessTab /></Show>
								<Show when={state.page.get() === 'quotes'}><QuotesTabContent /></Show>
								<Show when={state.page.get() === 'style'}><StyleTabContent /></Show>
								<Show when={state.page.get() === 'about'}><AboutTabContent /></Show>
								<Show when={state.page.get() === 'debug'}><DebugTabContent /></Show>
							</div>
						</Show>
					</Loading>
					<footer>
						Based on News Feed Eradicator by <a href="https://west.io/">Jordan West</a> and <a href="https://github.com/jordwest/news-feed-eradicator/graphs/contributors">contributors</a>
						<Loading><div>{versionText(state.siteList())}</div></Loading>
					</footer>
				</main>
			</div>
		</div>
	</OptionsPageStateContext>
};

render(h(OptionsPage), document.querySelector("#root")!);
