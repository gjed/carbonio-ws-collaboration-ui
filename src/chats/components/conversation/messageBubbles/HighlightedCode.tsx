/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { FC, useEffect, useMemo, useState } from 'react';

type Highlighter = typeof import('./highlighter').default;
type RootNode = ReturnType<Highlighter['highlight']>['children'][number];
type ElementNode = Extract<RootNode, { type: 'element' }>;
type HighlightNode = RootNode | ElementNode['children'][number];

const loadHighlighter = (): Promise<Highlighter> =>
	import(/* webpackChunkName: "codeHighlighter" */ './highlighter').then(
		(module) => module.default
	);

function renderNodes(nodes: HighlightNode[]): React.ReactNode {
	return [...nodes.entries()].map(([index, node]) => {
		if (node.type === 'text') return node.value;
		if (node.type !== 'element') return null;
		return (
			<span key={`${node.type}-${index}`} className={[node.properties.className].flat().join(' ')}>
				{renderNodes(node.children)}
			</span>
		);
	});
}

type HighlightedCodeProps = {
	language: string;
	code: string;
};

// the code is readable from the first render: colours are added when the
// highlighter is loaded and knows the language
const HighlightedCode: FC<HighlightedCodeProps> = ({ language, code }) => {
	const [highlighter, setHighlighter] = useState<Highlighter>();

	useEffect(() => {
		if (!language) return undefined;
		let isMounted = true;
		loadHighlighter()
			.then((loaded) => {
				if (isMounted) setHighlighter(loaded);
			})
			.catch(() => undefined);
		return (): void => {
			isMounted = false;
		};
	}, [language]);

	const content = useMemo(
		() =>
			language && highlighter?.registered(language)
				? renderNodes(highlighter.highlight(language, code).children)
				: code,
		[code, highlighter, language]
	);

	return <code>{content}</code>;
};

export default HighlightedCode;
