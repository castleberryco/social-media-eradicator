.PHONY: build release check clean install dev package-source

# Keep the existing make and make package-source entry points.
build package-source: release

release: check
	bun run src/dev/release.ts

check:
	bun install --frozen-lockfile
	bun run tsc --noEmit
	bun test ./src

dev: install
	bun run src/dev/build.ts --watch

install:
	bun install

clean:
	rm -rf dist
	rm -rf build
	rm -rf node_modules
