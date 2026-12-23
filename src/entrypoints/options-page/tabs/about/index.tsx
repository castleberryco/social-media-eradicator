import { useOptionsPageState } from "../../state";

export const AboutTabContent = () => {
	const state = useOptionsPageState();

	return <div class="p-8 space-y-4">
		<div class="prose">
			<h2 class="brand">Social Media Eradicator</h2>
			<p>Choose which parts of a website to hide and use the rest as usual. You can replace feeds with quotes or leave the space clear.</p>
			<h3>About this fork</h3>
			<p>This extension builds on <a href="https://github.com/jordwest/news-feed-eradicator">News Feed Eradicator</a>, created by <a href="https://west.io/">Jordan West</a> in 2012 and maintained with <a href="https://github.com/jordwest/news-feed-eradicator/graphs/contributors">contributors</a>.</p>
			<p>View the <a href="https://github.com/castleberryco/social-media-eradicator">source code</a> and <a href="https://github.com/castleberryco/social-media-eradicator/blob/main/LICENSE">AGPL-3.0 license</a> or <a href="https://gumroad.com/l/news-feed-eradicator">support the original developer</a>.</p>
		</div>
		<button class="secondary font-sm" onClick={() => state.page.set('debug')}>Show debug info</button>
	</div>;
};
