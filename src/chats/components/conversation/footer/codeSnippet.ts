/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export type CodeSnippet = { language: string; code: string };

type SnippetLanguage = { label: string; value: string; extension: string };

// value is the language written on the fence: the highlighter of the message
// bubble knows all of them
export const SNIPPET_LANGUAGES: SnippetLanguage[] = [
	{ label: 'Bash', value: 'bash', extension: 'sh' },
	{ label: 'C', value: 'c', extension: 'c' },
	{ label: 'C++', value: 'cpp', extension: 'cpp' },
	{ label: 'C#', value: 'csharp', extension: 'cs' },
	{ label: 'CSS', value: 'css', extension: 'css' },
	{ label: 'Diff', value: 'diff', extension: 'diff' },
	{ label: 'Go', value: 'go', extension: 'go' },
	{ label: 'GraphQL', value: 'graphql', extension: 'graphql' },
	{ label: 'HTML', value: 'html', extension: 'html' },
	{ label: 'INI', value: 'ini', extension: 'ini' },
	{ label: 'Java', value: 'java', extension: 'java' },
	{ label: 'JavaScript', value: 'javascript', extension: 'js' },
	{ label: 'JSON', value: 'json', extension: 'json' },
	{ label: 'Kotlin', value: 'kotlin', extension: 'kt' },
	{ label: 'Less', value: 'less', extension: 'less' },
	{ label: 'Lua', value: 'lua', extension: 'lua' },
	{ label: 'Makefile', value: 'makefile', extension: 'mk' },
	{ label: 'Markdown', value: 'markdown', extension: 'md' },
	{ label: 'Perl', value: 'perl', extension: 'pl' },
	{ label: 'PHP', value: 'php', extension: 'php' },
	{ label: 'Python', value: 'python', extension: 'py' },
	{ label: 'R', value: 'r', extension: 'r' },
	{ label: 'Ruby', value: 'ruby', extension: 'rb' },
	{ label: 'Rust', value: 'rust', extension: 'rs' },
	{ label: 'SCSS', value: 'scss', extension: 'scss' },
	{ label: 'SQL', value: 'sql', extension: 'sql' },
	{ label: 'Swift', value: 'swift', extension: 'swift' },
	{ label: 'TypeScript', value: 'typescript', extension: 'ts' },
	{ label: 'Visual Basic', value: 'vb', extension: 'vb' },
	{ label: 'XML', value: 'xml', extension: 'xml' },
	{ label: 'YAML', value: 'yaml', extension: 'yaml' }
];

export function snippetToFile({ language, code }: CodeSnippet): File {
	const extension = SNIPPET_LANGUAGES.find(({ value }) => value === language)?.extension ?? 'txt';
	return new File([code], `snippet.${extension}`, { type: 'text/plain' });
}
