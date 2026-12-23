# Custom blocking controls

Edit `controls.ts` to customize an existing site. The build downloads the original
site list. At runtime, `loadSitelist` chooses a debug override, a cached list, or
the bundled copy, in that order. It applies our controls in memory so both
Settings and the service worker see the same list. The cache stays in the
upstream format. The changes apply even if Chrome already has a cached list.

Each control has a stable ID, a title, CSS selectors for distractions, and an
optional redirect pattern for dedicated pages. A new ID adds a switch. Reusing an upstream ID
keeps saved choices, replaces the region, and retains any upstream selectors
that already apply on all paths for site-wide controls. A scoped control uses
only its own selectors on its listed paths. Instagram Explore hides media
tiles on the landing page without redirecting or hiding search. Its styles
stop when leaving Explore so profile grids remain usable.

The worker checks the site switch, region preferences, snooze, and pathname.
The content script sends blocked visits to the same site's homepage using
`location.replace`, so Back won't reopen the blocked page. It checks the current
pathname again before redirecting. An embedded video or a link on another
page may use different markup and need its own selector.

## Testing

1. Run `bun test` and `bun run tsc --noEmit` from the project root.
2. Run `bun run src/dev/build.ts` or use a running `make dev` watcher.
3. Reload the extension in Chrome, then refresh the open site tabs.
4. Check each switch with a direct visit and an in-site link. Disable it,
   try again, and check that snoozing temporarily allows the same visit.
5. Check messages, profiles, Marketplace, search, and ordinary YouTube videos.
   If a shortcut is still visible, record the page and the link destination
   before editing the selectors.
