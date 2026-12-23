import { resolve } from 'node:path';

export function firefoxPackages(directory: string, version: string) {
	const base = resolve(directory, 'firefox-' + version);
	return {
		unsigned: base + '-unsigned.zip',
		source: base + '-source.zip',
		receipt: base + '-checksums.json',
	};
}

export async function checksums(files: ReturnType<typeof firefoxPackages>) {
	const digest = async (path: string) =>
		new Bun.CryptoHasher('sha256').update(await Bun.file(path).arrayBuffer()).digest('hex');
	return { unsigned: await digest(files.unsigned), source: await digest(files.source) };
}
