# Custom blocking controls

Edit `controls.ts` to customize an existing site. The build downloads the original
site list. At runtime, `loadSitelist` chooses a debug override, a cached list, or
the bundled copy, in that order. It applies our controls in memory so both
Settings and the service worker see the same list. The cache stays in the
upstream format. The changes apply even if Chrome already has a cached list.

All rule sources must pass the checks in [validate.ts](validate.ts). Review
changes to hosts and regular expressions there before accepting a new upstream
format. A rejected download stops the build. At runtime, invalid overrides
and caches fall back to the next source. Validation limits what rules can
contain, but a valid selector could still hide useful content. Test the sites
after updating the list.

Each control has a stable ID, a title, CSS selectors for distractions, and an
optional redirect pattern for dedicated pages. A new ID adds a switch. Reusing an upstream ID
keeps saved choices, replaces the region, and retains any upstream selectors
that already apply on all paths for site-wide controls. A scoped control uses
only its own selectors on its listed paths. Instagram Explore hides media
tiles on the landing page without redirecting or hiding search. Its styles
stop when leaving Explore so profile grids remain usable.

The worker checks the site switch, region preferences, temporary access for a single region, and pathname.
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

## Intentional access

In the extension settings, Access replaces global snooze. Choose one blocked
feature, write an intention (20 characters minimum), type the 100-character
code and start the two-minute wait. Confirm to begin five minutes of access.
Cancel or reload to discard the challenge. End access restores blocking early.

Only the site ID, region ID and expiry are saved for temporary access. The
worker checks those values whenever it evaluates a page, including direct
links. The content script requests fresh rules when the deadline passes.
Old snooze preferences and deadlines no longer pause blocking.

Changing a switch in Websites changes the saved preference until you switch
it back. Blocking settings start locked. Adding protection is immediate.
Request an unlock and return 24 hours later to select Unlock settings.
The request survives restarts and can be canceled. No switch changes
automatically. Once unlocked, settings stay editable until you select
Lock settings. Temporary Access is independent of this delay.

On first use of this version the extension unblocks Facebook Groups feed
and blocks Instagram Explore suggestions. It preserves your other choices
and any subsequent changes. Browser permissions remain under your control.
