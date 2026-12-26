/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export type CodeColors = {
	background: string;
	border: string;
	text: string;
	muted: string;
	keyword: string;
	string: string;
	number: string;
	title: string;
	type: string;
	tag: string;
	addition: string;
	deletion: string;
};

export const LIGHT_CODE_COLORS: CodeColors = {
	background: '#f5f6f8',
	border: '#cfd5dc',
	text: '#1f2328',
	muted: '#59636e',
	keyword: '#b31d28',
	string: '#0a3069',
	number: '#0550ae',
	title: '#6639ba',
	type: '#953800',
	tag: '#116329',
	addition: '#116329',
	deletion: '#82071e'
};

export const DARK_CODE_COLORS: CodeColors = {
	background: '#22272e',
	border: '#444c56',
	text: '#e6edf3',
	muted: '#adbac7',
	keyword: '#ff938a',
	string: '#a5d6ff',
	number: '#79c0ff',
	title: '#d2a8ff',
	type: '#ffa657',
	tag: '#7ee787',
	addition: '#7ee787',
	deletion: '#ffb3ad'
};

export const tokenStyles = (colors: CodeColors): string => `
	.hljs-comment,
	.hljs-quote,
	.hljs-meta {
		color: ${colors.muted};
	}
	.hljs-keyword,
	.hljs-doctag,
	.hljs-template-tag {
		color: ${colors.keyword};
	}
	.hljs-string,
	.hljs-regexp,
	.hljs-link {
		color: ${colors.string};
	}
	.hljs-number,
	.hljs-literal,
	.hljs-symbol,
	.hljs-attr,
	.hljs-attribute,
	.hljs-variable,
	.hljs-template-variable,
	.hljs-property,
	.hljs-operator {
		color: ${colors.number};
	}
	.hljs-title,
	.hljs-section {
		color: ${colors.title};
	}
	.hljs-type,
	.hljs-built_in,
	.hljs-bullet {
		color: ${colors.type};
	}
	.hljs-name,
	.hljs-selector-tag,
	.hljs-selector-id,
	.hljs-selector-class,
	.hljs-selector-attr,
	.hljs-selector-pseudo {
		color: ${colors.tag};
	}
	.hljs-addition {
		color: ${colors.addition};
	}
	.hljs-deletion {
		color: ${colors.deletion};
	}
	.hljs-emphasis {
		font-style: italic;
	}
	.hljs-strong {
		font-weight: 700;
	}
`;
