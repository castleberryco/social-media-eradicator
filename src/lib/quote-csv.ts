import Papa from 'papaparse';

export const maxCsvBytes = 1024 * 1024;
const maxRows = 5000;

export function parseQuotes(text: string) {
	const result = Papa.parse<string[]>(text, {
		skipEmptyLines: 'greedy',
		preview: maxRows + 2, // Include the header and detect overflow.
	});
	if (result.errors.length || result.data.length > maxRows + 1 ||
		result.data.some(row => row.length > 32 || row.some(value => value.length > 4096))) {
		throw Error('Invalid or oversized quote list');
	}
	return result.data;
}

export function exportQuotes(rows: (string | boolean | null)[][]) {
	return Papa.unparse(rows, { escapeFormulae: /^(?:[\t\r\n]|\s*[=+@-])/ });
}
