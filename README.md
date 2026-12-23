# Social Media Eradicator

This personal fork of [News Feed Eradicator](https://github.com/jordwest/news-feed-eradicator)
by Jordan West and contributors hides distracting feeds and short videos.
The original [AGPL-3.0 license](LICENSE) applies. See [custom blocking controls](src/rules/README.md)
for how site rules and preferences work.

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
   No command here signs, uploads, publishes or changes Git history.

| Browser | Output and next step |
| --- | --- |
| Chrome | Reload the unpacked `build/` extension at `chrome://extensions/`, then refresh open sites. The ZIP is a separate package. |
| Firefox | Test the unsigned ZIP using `about:debugging`. For a new signed release, submit the unsigned ZIP and matching source ZIP as a new version of the existing unlisted add-on. Install the signed XPI from Mozilla. |
| Safari with Userscripts | The command replaces `local/safari/Social-Media-Eradicator.user.js` and saves a copy in the release folder. Keep Userscripts pointed at `local/safari/` and refresh the sites. Edit the preset in `src/dev/userscript.ts` and behavior in `src/dev/userscript-runtime.ts`. |
| Safari temporary extension | The Safari ZIP is for testing the full settings and quotes interface. Disable the userscript during that test to prevent double blocking. |

The Firefox source ZIP includes the exact rules snapshot and build instructions.
The release command extracts both ZIPs, rebuilds the extension from that source,
and checks that every file matches. A failed check stops the release before the
local installs are updated. The old `make`, `make build` and `make package-source`
commands also run the complete release.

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
