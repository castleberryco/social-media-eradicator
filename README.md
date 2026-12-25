# Social Media Eradicator

This personal fork of [News Feed Eradicator](https://github.com/jordwest/news-feed-eradicator)
by Jordan West and contributors hides distracting feeds and short videos.
The original [AGPL-3.0 license](LICENSE) applies. See [custom blocking controls](src/rules/README.md)
for how site rules and preferences work.

## Privacy and site access

The extension requests access when you enable a site. Its content script can
read and change the page on that site. It sends the current pathname to the
extension worker to decide what to hide. There is no browsing-history or cookie
permission. Browser storage and exported files can still be read by someone
with access to your profile or files.

Starting in 3.2.2, only built-in quotes appear on websites by default.
Existing custom lists stay in settings. Enable **Quotes → Show custom quotes
on websites** only for text you are comfortable sharing with those sites.
The alarms permission lets the extension clear an expired temporary access
record. The access deadline still applies while the browser is asleep.

CSV imports accept up to 1 MiB, 5,000 quotes, 32 columns and 4,096 characters
per cell. Exports prefix formula-like cells with an apostrophe for spreadsheet
safety. The apostrophe stays in the text on reimport.

## Build and release on macOS

Run commands in the repository root. The build uses [Bun](https://bun.com/)
(tested with 1.5.0), Make, zip, unzip and diff. Releases download the upstream
website rules once and use that snapshot for all packages.

| Command | Result |
| --- | --- |
| `make dev` | Rebuild Chrome in `build/` as you edit `src/`. Stop with Control+C. |
| `make check` | Install locked dependencies, type-check the source and run tests. |
| `make release` | Run checks, build packages, verify the Firefox source rebuild and refresh the local Chrome and Safari files. |

### Release checklist

1. For a new version, update `version` in `package.json` (for example, 3.1.0 to 3.1.1).
   Leave the version unchanged for a local rehearsal. Keep the Firefox ID stable.
2. Stop any development watcher and run `make release`. The command builds the
   current files on disk, including uncommitted changes. Review the changes before sharing.
3. Find the packages in `dist/<version>/`. Repeating a version replaces its generated
   files. Keep copies of submitted archives and signed downloads outside the build
   directories. The existing `make clean` command removes all of `dist/` and `build/`.
4. Test the local installs. Commit and push source changes with GitHub Desktop.
   These build commands leave Git history untouched and never submit a release.

| Browser | Output and next step |
| --- | --- |
| Chrome | Reload the unpacked `build/` extension at `chrome://extensions/`, then refresh open sites. The ZIP is a separate package. |
| Firefox | Test the unsigned ZIP using `about:debugging`. Follow the Firefox publishing steps below for signing. |
| Safari with Userscripts | The command replaces `local/safari/Social-Media-Eradicator.user.js` and saves a copy in the release folder. Keep Userscripts pointed at `local/safari/` and refresh the sites. Edit the preset in `src/dev/userscript.ts` and behavior in `src/dev/userscript-runtime.ts`. |
| Safari temporary extension | The Safari ZIP is for testing the full settings and quotes interface. Disable the userscript during that test to prevent double blocking. |

The Firefox source ZIP includes the exact rules snapshot and build instructions.
The release command extracts both ZIPs, rebuilds the extension from that source,
and checks that every file matches. A failed check stops the release before the
local installs are updated. The old `make`, `make build` and `make package-source`
commands also run the complete release.

## Firefox publishing on your Mac

Version 3.2.1 introduces automatic updates for Firefox. Install this signed
XPI once over 3.2.0. In `about:addons`, open Social Media Eradicator and set
**Allow automatic updates** to **On**. Firefox normally checks once a day.
You can also use the gear menu and **Check for Updates**.
Publishing uses [Mozilla's web-ext](https://extensionworkshop.com/documentation/develop/web-ext-command-reference/)
with the unlisted channel and the existing ID `social-media-eradicator@castleberryco`.
The separate lockfile in `tools/firefox/` keeps publishing dependencies out
of the browser build and the source ZIP.

### One-time setup

1. Sign in as the add-on owner and open [Mozilla API credentials](https://addons.mozilla.org/developers/addon/api/key/).
   Obtain your JWT issuer and JWT secret. Keep both private.
2. In Terminal at the repository root, run `make setup-firefox`.
   Paste the issuer first, then the secret, repeating each if prompted to confirm.
   The password prompts hide your input. Never paste either value into a command,
   chat, screenshot or project file. Run setup again to replace the Keychain entries.

3. Install [GitHub CLI](https://cli.github.com/) with `brew install gh` and run
   `gh auth login --hostname github.com --web` as the owner of the fork.
   GitHub Desktop and the CLI have separate sign-ins. Existing Mozilla
   credentials can be reused. Run `make check-github` to see which account
   the publisher uses without creating a release.

If your default GitHub CLI folder is read-only, sign in once with
`GH_CONFIG_DIR="$HOME/.local/share/gh" gh auth login --hostname github.com --web`.
The publish, resume and account check commands automatically find this login.
An explicit `GH_CONFIG_DIR`, `XDG_CONFIG_HOME` or existing default login
takes precedence. No shell profile changes are needed.

### Each new release

1. Increase the version in `package.json`. Run `make release` and test the build.
   Repeat after changes. Commit, merge into your fork's main and push.
2. Run `make preview-firefox` to check both ZIPs, the Firefox ID, update URL
   and version, and run Mozilla's self-hosted linter without uploading.
3. From a clean, synced main, run `make publish-firefox`. Verify the version
   and type it to confirm both unlisted Mozilla signing and public GitHub
   distribution. Approve Keychain access if prompted.
4. After signing, the publisher compares the downloaded payload against the
   original, hashes the exact signed XPI, and publishes it and `updates.json`
   on a [GitHub release](https://github.com/castleberryco/social-media-eradicator/releases)
   tagged with the version at the verified commit. Anyone can download the XPI.
   The local archive in `local/firefox/<version>/` survives `make clean`.
5. Verify the [update feed](https://github.com/castleberryco/social-media-eradicator/releases/latest/download/updates.json)
   and the XPI download. Keep this repository public and ensure the latest
   release always includes this file. Mark unrelated releases as non-latest.
   Firefox follows the URL embedded in the installed extension.

### First install

From Firefox's `about:addons` gear menu, use **Install Add-on From File…**
with the signed XPI. Keep the same add-on ID on every release. Versions before
3.2.1 need this manual step to learn the feed address. See [Mozilla's update
guide](https://extensionworkshop.com/documentation/manage/updating-your-extension/).

### If publishing stops

The command waits up to 15 minutes for approval. Closing Terminal or timing out
doesn't cancel an upload. Check [Developer Hub](https://addons.mozilla.org/developers/)
for the version and its source archive. If the version exists, finish any missing
source upload there and download the XPI after approval. Put exactly one
signed XPI in the existing `local/firefox/<version>/` folder with the original
ZIPs and checksums. If GitHub publishing failed, inspect GitHub Releases for
a partial draft or a published tag first. With no conflicting draft or tag,
run `make resume-firefox` on the same release commit to publish to GitHub
without another Mozilla submission.

The local version folder records an attempt, including interrupted submissions.
The command blocks versions at or below 3.2.0 or any recorded attempt on this Mac.
It cannot see submissions made elsewhere. Only if you confirm Mozilla has no
submission for that version, move its attempt folder outside `local/firefox/`
and retry.

## Original project resources

The following links and contribution notes refer to the upstream project.
They install Jordan West's version, which can conflict with this fork if both are enabled.

[Install Chrome Extension](https://chrome.google.com/webstore/detail/news-feed-eradicator-for/fjcldmjmjhkklehbacihaiopjklihlgg?hl=en)

[Install Firefox Add-on](https://addons.mozilla.org/en-US/firefox/addon/news-feed-eradicator/)

---------

## Contributing to News Feed Eradicator

### Fixing sites

Site lists are now maintained in a separate repo: [github.com/jordwest/news-feed-eradicator-lists](https://github.com/jordwest/news-feed-eradicator-lists).

### Reporting issues

For *bugs only*, please use the [issue tracker](https://github.com/jordwest/news-feed-eradicator/issues).

### Feature requests, ideas, etc

For feature requests, ideas, and new site suggestions, please use the [Ideas discussion board](https://github.com/jordwest/news-feed-eradicator/discussions/categories/ideas). Check first if your idea already exists and give it an upvote if so.

### Pull requests

In general, pull requests are only accepted for bug fixes or documentation improvements. In terms of features I mostly consider the project "done" and would like to keep it minimal and simple to reduce the maintenance burden. If you have ideas, please post in the [Ideas discussion board](https://github.com/jordwest/news-feed-eradicator/discussions/categories/ideas). You are of course welcome to fork the project if you'd like to make a more complex version.

### Maintaining the Firefox publishing tools

Run `bun audit` in both the project root and `tools/firefox` when updating
dependencies. The Firefox toolchain has its own lockfile. Its overrides and
one-line domutils patch keep the older CSS selector adapter used by Mozilla's
linter working with the updated packages. Recheck whether the patch is still
needed after upgrading web-ext. Test a clean install and `make preview-firefox`
before publishing. These tools stay outside the installed extension.
