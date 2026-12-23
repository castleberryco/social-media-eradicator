import { blocksDestination } from '../rules/controls';
import type { safariRules } from './userscript';

declare const SAFARI_RULES: ReturnType<typeof safariRules>;

const site = SAFARI_RULES.find(s => s.hosts.includes(location.hostname));
if (site && window.top === window) {
	const style = document.createElement('style');
	let previousPath: string | undefined;
	const refresh = () => {
		const path = location.pathname;
		if (path === previousPath && style.isConnected) return;
		if (site.regions.some(region => blocksDestination(site.id, region.id, path))) {
			location.replace('/');
			return;
		}
		if (!document.documentElement) return;
		previousPath = path;
		const active = site.regions.filter(({ paths }) =>
			paths === '*' || paths.some(p => typeof p === 'string' ? p === path : new RegExp(p.regexp).test(path))
		);
		style.textContent = active.flatMap(region => region.selectors)
			.map(selector => selector + ' { display: none !important; }').join('\n');
		if (!style.isConnected) (document.head || document.documentElement).appendChild(style);
	};
	refresh();
	window.addEventListener('pageshow', refresh);
	window.addEventListener('popstate', refresh);
	window.setInterval(refresh, 100);
}
