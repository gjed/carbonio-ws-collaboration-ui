/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { SNIPPET_LANGUAGES, snippetToFile } from './codeSnippet';
import highlighter from '../messageBubbles/highlighter';

describe('codeSnippet', () => {
	test.each(SNIPPET_LANGUAGES.map(({ value }) => value))(
		'the message bubble can highlight %s',
		(language) => {
			expect(highlighter.registered(language)).toBe(true);
		}
	);

	test('the file has the extension of the language and the whole code', async () => {
		const file = snippetToFile({ language: 'python', code: 'print(1)\n' });
		expect(file.name).toBe('snippet.py');
		expect(file.size).toBe(9);
		expect(snippetToFile({ language: '', code: 'a' }).name).toBe('snippet.txt');
	});
});
