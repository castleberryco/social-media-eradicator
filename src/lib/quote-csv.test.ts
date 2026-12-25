import { expect, test } from 'bun:test';
import { exportQuotes, parseQuotes } from './quote-csv';

test('quotes round trip and spreadsheet prefixes are escaped as text', () => {
	const rows = [['quote', 'author'], ['Hello, "world"\nAgain', 'García']];
	expect(parseQuotes(exportQuotes(rows))).toEqual(rows);
	const prefixes = ['=1', '  +1', '-1', '@name', '\ttab', '\rline'];
	expect(parseQuotes(exportQuotes([prefixes]))[0]).toEqual(prefixes.map(p => "'" + p));
});

test('accept 5000 quotes and reject excessive or malformed imports', () => {
	const file = 'quote,author\n' + 'Hello,Sam\n'.repeat(5000);
	expect(parseQuotes(file)).toHaveLength(5001);
	expect(() => parseQuotes(file + 'One more,Me')).toThrow();
	expect(() => parseQuotes('quote,author\n"unfinished,Me')).toThrow();
	expect(() => parseQuotes('quote,author\n' + 'a'.repeat(4097) + ',Me')).toThrow();
});
