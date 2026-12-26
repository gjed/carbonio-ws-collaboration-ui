/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import 'monaco-editor/features/bracketMatching/register.js';
import 'monaco-editor/features/caretOperations/register.js';
import 'monaco-editor/features/clipboard/register.js';
import 'monaco-editor/features/codicon/register.js';
import 'monaco-editor/features/comment/register.js';
import 'monaco-editor/features/contextmenu/register.js';
import 'monaco-editor/features/cursorUndo/register.js';
import 'monaco-editor/features/find/register.js';
import 'monaco-editor/features/folding/register.js';
import 'monaco-editor/features/indentation/register.js';
import 'monaco-editor/features/lineSelection/register.js';
import 'monaco-editor/features/linesOperations/register.js';
import 'monaco-editor/features/multicursor/register.js';
import 'monaco-editor/features/readOnlyMessage/register.js';
import 'monaco-editor/features/smartSelect/register.js';
import 'monaco-editor/features/toggleTabFocusMode/register.js';
import 'monaco-editor/features/tokenization/register.js';
import 'monaco-editor/features/wordHighlighter/register.js';
import 'monaco-editor/features/wordOperations/register.js';
import 'monaco-editor/languages/definitions/register.all.js';
// features/suggest registers only the inline completions, not the list of words
import 'monaco-editor/editor/contrib/suggest/browser/suggestController';
import * as monaco from 'monaco-editor/editor/editor.api.js';

// Only the features and the tokenizers listed above are bundled. The package
// entry point would add the TypeScript, JSON, CSS and HTML language services.
window.MonacoEnvironment = {
	getWorker: (): Worker =>
		new Worker(new URL('monaco-editor/editor/editor.worker.js', import.meta.url))
};

function toMonacoLanguage(tag: string): string {
	const name = tag.toLowerCase();
	// JSON has no tokenizer outside its language service
	if (name === 'json') return 'javascript';
	const languages = monaco.languages.getLanguages();
	const language =
		languages.find(({ id }) => id === name) ??
		languages.find(
			({ aliases, extensions }) =>
				aliases?.some((alias) => alias.toLowerCase() === name) || extensions?.includes(`.${name}`)
		);
	return language?.id ?? 'plaintext';
}

export type CodeEditor = {
	setLanguage: (tag: string) => void;
	setDarkTheme: (isDark: boolean) => void;
	dispose: () => void;
};

type CodeEditorOptions = {
	code: string;
	readOnly: boolean;
	ariaLabel: string;
	onChange: (code: string) => void;
};

export function createCodeEditor(
	container: HTMLElement,
	{ code, readOnly, ariaLabel, onChange }: CodeEditorOptions
): CodeEditor {
	const model = monaco.editor.createModel(code);
	model.setEOL(monaco.editor.EndOfLineSequence.LF);
	model.onDidChangeContent(() => onChange(model.getValue()));
	const editor = monaco.editor.create(container, {
		model,
		readOnly,
		// without this, Tab would never leave an editor it cannot write in
		tabFocusMode: readOnly,
		ariaLabel,
		automaticLayout: true,
		minimap: { enabled: false },
		scrollBeyondLastLine: false
	});
	editor.focus();

	return {
		setLanguage: (tag): void => monaco.editor.setModelLanguage(model, toMonacoLanguage(tag)),
		setDarkTheme: (isDark): void => monaco.editor.setTheme(isDark ? 'vs-dark' : 'vs'),
		dispose: (): void => {
			editor.dispose();
			model.dispose();
		}
	};
}
