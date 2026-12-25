.PHONY: build release check clean install dev package-source

# Keep the existing make and make package-source entry points.
build package-source: release

release: check
	bun run src/dev/release.ts

check:
	bun install --frozen-lockfile
	bun run tsc --noEmit
	bun test ./src ./tools/firefox

dev: install
	bun run src/dev/build.ts --watch

install:
	bun install

clean:
	rm -rf dist
	rm -rf build
	rm -rf node_modules

.PHONY: setup-firefox firefox-tools preview-firefox publish-firefox resume-firefox check-github

# Use the alternate login only when gh has no configured or default profile.
ifeq ($(strip $(GH_CONFIG_DIR)$(XDG_CONFIG_HOME)$(wildcard $(HOME)/.config/gh/hosts.yml)),)
ifneq ($(wildcard $(HOME)/.local/share/gh/hosts.yml),)
publish-firefox resume-firefox check-github: export GH_CONFIG_DIR := $(HOME)/.local/share/gh
endif
endif

check-github:
	gh api --hostname github.com user --jq .login

setup-firefox:
	@echo 'Paste the Mozilla JWT issuer at the hidden password prompts.'
	@/usr/bin/security add-generic-password -U -T "" -a issuer -s social-media-eradicator.amo -w
	@echo 'Now paste the Mozilla JWT secret at the hidden password prompts.'
	@/usr/bin/security add-generic-password -U -T "" -a secret -s social-media-eradicator.amo -w

firefox-tools:
	cd tools/firefox && bun install --frozen-lockfile --ignore-scripts

preview-firefox: firefox-tools
	bun run tools/firefox/publish.ts preview

publish-firefox: firefox-tools
	bun run tools/firefox/publish.ts publish

resume-firefox: firefox-tools
	bun run tools/firefox/publish.ts resume
