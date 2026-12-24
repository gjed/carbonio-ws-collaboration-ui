/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { parseBlocks } from './markdownLite';

describe('markdownLite', () => {
	describe('fences', () => {
		test('a fence with a language is a code block', () => {
			expect(parseBlocks('```ts\nconst a = 1;\n```')).toEqual([
				{ type: 'codeBlock', language: 'ts', code: 'const a = 1;' }
			]);
		});

		test('a one-line fence is a code block', () => {
			expect(parseBlocks('```npm run build```')).toEqual([
				{ type: 'codeBlock', language: '', code: 'npm run build' }
			]);
		});

		test('a one-line fence between text lines does not swallow them', () => {
			expect(parseBlocks('run\n``` npm test ```\nthen push')).toEqual([
				{ type: 'paragraph', content: 'run' },
				{ type: 'codeBlock', language: '', code: 'npm test' },
				{ type: 'paragraph', content: 'then push' }
			]);
		});

		test('text after the language is kept apart from the code', () => {
			expect(parseBlocks('```ts title=app.ts\nconst a = 1;\n```\nafter')).toEqual([
				{ type: 'codeBlock', language: 'ts', info: 'title=app.ts', code: 'const a = 1;' },
				{ type: 'paragraph', content: 'after' }
			]);
		});

		test.each([1, 2, 3])('a fence indented by %i spaces loses that indentation', (size) => {
			const indentation = ' '.repeat(size);
			const source = ['```js', 'if (a) {', '  b();', '}', '```']
				.map((line) => `${indentation}${line}`)
				.join('\n');
			expect(parseBlocks(`${source}\nafter`)).toEqual([
				{ type: 'codeBlock', language: 'js', code: 'if (a) {\n  b();\n}' },
				{ type: 'paragraph', content: 'after' }
			]);
		});

		test('a fence indented by four spaces is text', () => {
			expect(parseBlocks('    ```js\n    a\n    ```')).toEqual([
				{ type: 'paragraph', content: '    ```js\n    a\n    ```' }
			]);
		});

		test('an opening fence without a closing fence stays literal text', () => {
			expect(parseBlocks('look\n```ts\nconst a = 1;\n\n- item')).toEqual([
				{ type: 'paragraph', content: 'look\n```ts\nconst a = 1;' },
				{ type: 'blank' },
				{ type: 'list', ordered: false, start: 1, items: ['item'] }
			]);
		});

		test('a lone fence marker is text', () => {
			expect(parseBlocks('```')).toEqual([{ type: 'paragraph', content: '```' }]);
		});

		test('backticks inside a line of code do not close the block', () => {
			expect(parseBlocks('```js\nconst fence = "```";\n```')).toEqual([
				{ type: 'codeBlock', language: 'js', code: 'const fence = "```";' }
			]);
		});
	});
});
