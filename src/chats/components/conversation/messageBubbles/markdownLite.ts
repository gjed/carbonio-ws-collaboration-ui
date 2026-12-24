/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Chat-oriented markdown subset: everything not in the whitelist below stays
// literal by construction (headings, hr, tables, images, indentation, blank
// lines). Compared to CommonMark we intentionally drop: HTML entities,
// reference-style links, nested blockquotes, multi-line list items, emphasis
// spanning newlines, bold-inside-italic with * markers. A backslash escapes
// only the characters in ESCAPE.

export type InlineToken =
	| { type: 'text'; value: string }
	| { type: 'literal'; value: string }
	| { type: 'code'; value: string }
	| { type: 'link'; href: string; text: string }
	| { type: 'strong' | 'em' | 'del'; children: InlineToken[] };

export type Block =
	| { type: 'paragraph'; content: string }
	| { type: 'blank' }
	| { type: 'quote'; content: string }
	| { type: 'list'; ordered: boolean; start: number; items: string[] }
	| { type: 'codeBlock'; language: string; info?: string; code: string };

// opening line: up to three spaces, the backticks, the language and any other text
const FENCE_OPEN = /^( {0,3})```[ \t]*([^\s`]{0,50})(?:\s([^`]*))?$/;
const FENCE_CLOSE = /^ {0,3}```\s*$/;
const FENCE_ONE_LINE = /^ {0,3}```(?!`)((?:(?!```).)+)```\s*$/;
const QUOTE_LINE = /^> ?/;
const UL_ITEM = /^[-*] /;
const OL_ITEM = /^(\d{1,9})\. /;

// a code line that would close the block is written with a backslash in front of
// its backticks
const FENCE_CLOSE_IN_CODE = /^( {0,3})(\\*```\s*)$/;
const ESCAPED_FENCE_CLOSE = /^( {0,3})\\(\\*```\s*)$/;

type BlockScan = { block: Block; next: number };

function consumeWhile(
	lines: string[],
	start: number,
	matches: (line: string) => boolean
): { taken: string[]; next: number } {
	let index = start;
	while (index < lines.length && matches(lines[index])) {
		index += 1;
	}
	return { taken: lines.slice(start, index), next: index };
}

function scanFence(lines: string[], index: number): BlockScan | null {
	const oneLine = FENCE_ONE_LINE.exec(lines[index]);
	if (oneLine?.[1].trim()) {
		return {
			block: { type: 'codeBlock', language: '', code: oneLine[1].trim() },
			next: index + 1
		};
	}

	const fence = FENCE_OPEN.exec(lines[index]);
	if (!fence) return null;

	const { taken, next } = consumeWhile(lines, index + 1, (line) => !FENCE_CLOSE.test(line));
	// unclosed fence: the opening line stays literal text
	if (next === lines.length) return null;

	const [, indentation, language, info] = fence;
	const indentationPattern = new RegExp(`^ {0,${indentation.length}}`);
	return {
		block: {
			type: 'codeBlock',
			language,
			...(info?.trim() && { info: info.trim() }),
			code: taken
				.map((line) => line.replace(indentationPattern, '').replace(ESCAPED_FENCE_CLOSE, '$1$2'))
				.join('\n')
		},
		next: next + 1
	};
}

// the inverse of scanFence: parsing the result gives back the same code
export function buildFence(language: string, code: string): string {
	const lines = code
		.replaceAll(/\r\n?/g, '\n')
		.split('\n')
		.map((line) => line.replace(FENCE_CLOSE_IN_CODE, '$1\\$2'));
	return [`\`\`\`${language}`, ...lines, '```'].join('\n');
}

// text is what precedes the caret: true when it opens a fence and does not close it
export function endsInsideFence(text: string): boolean {
	return text
		.split('\n')
		.reduce((isOpen, line) => (isOpen ? !FENCE_CLOSE.test(line) : FENCE_OPEN.test(line)), false);
}

function scanQuote(lines: string[], index: number): BlockScan {
	const { taken, next } = consumeWhile(lines, index, (line) => QUOTE_LINE.test(line));
	return {
		block: { type: 'quote', content: taken.map((line) => line.replace(QUOTE_LINE, '')).join('\n') },
		next
	};
}

function scanList(lines: string[], index: number): BlockScan | null {
	const orderedItem = OL_ITEM.exec(lines[index]);
	if (!orderedItem && !UL_ITEM.test(lines[index])) return null;

	const marker = orderedItem ? OL_ITEM : UL_ITEM;
	const { taken, next } = consumeWhile(lines, index, (line) => marker.test(line));
	return {
		block: {
			type: 'list',
			ordered: Boolean(orderedItem),
			start: orderedItem ? Number(orderedItem[1]) : 1,
			items: taken.map((line) => line.replace(marker, ''))
		},
		next
	};
}

function startsBlock(lines: string[], index: number): boolean {
	const line = lines[index];
	return (
		line === '' ||
		QUOTE_LINE.test(line) ||
		UL_ITEM.test(line) ||
		OL_ITEM.test(line) ||
		scanFence(lines, index) !== null
	);
}

function scanParagraph(lines: string[], index: number): BlockScan {
	let next = index + 1;
	while (next < lines.length && !startsBlock(lines, next)) {
		next += 1;
	}
	return { block: { type: 'paragraph', content: lines.slice(index, next).join('\n') }, next };
}

function scanBlock(lines: string[], index: number): BlockScan {
	if (lines[index] === '') {
		return { block: { type: 'blank' }, next: index + 1 };
	}
	if (QUOTE_LINE.test(lines[index])) {
		return scanQuote(lines, index);
	}
	return scanFence(lines, index) ?? scanList(lines, index) ?? scanParagraph(lines, index);
}

export function parseBlocks(source: string): Block[] {
	const blocks: Block[] = [];
	const lines = source.replaceAll(/\r\n?/g, '\n').split('\n');
	let index = 0;

	while (index < lines.length) {
		const { block, next } = scanBlock(lines, index);
		blocks.push(block);
		index = next;
	}

	while (blocks.at(-1)?.type === 'blank') {
		blocks.pop();
	}
	return blocks;
}

// the global flag lets parseInline search from a position
const ESCAPE = /\\([*_~`])/g;
const CODE_SPAN = /`([^`\n]{1,2000})`/g;
const IMAGE = /!\[[^\]\n]{0,500}\]\([^)\n]{0,2000}\)/g;
const LINK = /\[([^\]\n]{1,500})\]\((https?:\/\/[^)\s]{1,2000}|mailto:[^)\s]{1,320})\)/g;
const AUTOLINK = /<(https?:\/\/[^\s>]{1,2000})>/g;
const BARE_URL = /https?:\/\/[^\s<>]{1,2000}/g;
const WWW_URL = /(?<![\w.])www\.[A-Za-z0-9-]{1,63}\.[^\s<>]{2,500}/g;
const EMAIL = /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,255}\.[A-Za-z]{2,24}/g;
// delimiters must hug their content (no inner leading/trailing space) so
// literal uses like "2 * 3 * 4" or snake_case identifiers are left alone; an
// escaped delimiter does not close the emphasis
const STRONG_ASTERISK = /\*\*(?!\s)([^\n]{1,1000}?)(?<![\s\\])\*\*/g;
const STRONG_UNDERSCORE = /(?<!\w)__(?!\s)([^\n]{1,1000}?)(?<![\s\\])__(?!\w)/g;
const EM_ASTERISK = /\*(?![\s*])((?:\\\*|[^*\n]){1,1000}?)(?<![\s\\])\*/g;
const EM_UNDERSCORE = /(?<!\w)_(?![\s_])((?:\\_|[^_\n]){1,1000}?)(?<![\s\\])_(?!\w)/g;
const DEL = /~~(?!\s)([^\n]{1,1000}?)(?<![\s\\])~~/g;

// bare URLs often end a sentence: trailing punctuation is not part of the link
function trimBareUrl(url: string): string {
	let trimmed = url.replace(/[.,;:!?'"]{1,20}$/, '');
	if (trimmed.endsWith(')') && !trimmed.includes('(')) {
		trimmed = trimmed.slice(0, -1);
	}
	return trimmed;
}

// emphasis content is re-tokenized recursively by parseInline; the rule only
// carries the raw content out
type RuleResult =
	| { token: InlineToken; length: number }
	| { emphasis: 'strong' | 'em' | 'del'; content: string; length: number };

type InlineRule = {
	pattern: RegExp;
	toResult: (match: RegExpExecArray) => RuleResult;
};

function emphasisRule(pattern: RegExp, emphasis: 'strong' | 'em' | 'del'): InlineRule {
	return {
		pattern,
		toResult: (match): RuleResult => ({ emphasis, content: match[1], length: match[0].length })
	};
}

const RULES: InlineRule[] = [
	{
		pattern: ESCAPE,
		toResult: (match): RuleResult => ({
			token: { type: 'text', value: match[1] },
			length: match[0].length
		})
	},
	{
		pattern: CODE_SPAN,
		toResult: (match): RuleResult => ({
			token: { type: 'code', value: match[1] },
			length: match[0].length
		})
	},
	// images degrade to their literal source; matched before the URL rules so
	// the inner URL is not linkified
	{
		pattern: IMAGE,
		toResult: (match): RuleResult => ({
			token: { type: 'literal', value: match[0] },
			length: match[0].length
		})
	},
	// the scheme allowlist in LINK/AUTOLINK/BARE_URL is the sanitizer:
	// javascript: and friends never match and stay plain text
	{
		pattern: LINK,
		toResult: (match): RuleResult => ({
			token: {
				type: 'link',
				href: match[2],
				text: match[1].replaceAll(ESCAPE, '$1')
			},
			length: match[0].length
		})
	},
	{
		pattern: AUTOLINK,
		toResult: (match): RuleResult => ({
			token: { type: 'link', href: match[1], text: match[1] },
			length: match[0].length
		})
	},
	{
		pattern: BARE_URL,
		toResult: (match): RuleResult => {
			const url = trimBareUrl(match[0]);
			return { token: { type: 'link', href: url, text: url }, length: url.length };
		}
	},
	// scheme-less www URLs are common in chat: link them with an http fallback
	{
		pattern: WWW_URL,
		toResult: (match): RuleResult => {
			const url = trimBareUrl(match[0]);
			return { token: { type: 'link', href: `http://${url}`, text: url }, length: url.length };
		}
	},
	{
		pattern: EMAIL,
		toResult: (match): RuleResult => ({
			token: { type: 'link', href: `mailto:${match[0]}`, text: match[0] },
			length: match[0].length
		})
	},
	emphasisRule(STRONG_ASTERISK, 'strong'),
	emphasisRule(STRONG_UNDERSCORE, 'strong'),
	emphasisRule(EM_ASTERISK, 'em'),
	emphasisRule(EM_UNDERSCORE, 'em'),
	emphasisRule(DEL, 'del')
];

type BestMatch = { match: RegExpExecArray; rule: InlineRule };

// matches holds the next match of each rule. A rule searches again only when the
// position has passed its match: searching after every token takes seconds on a
// crafted message
function findEarliestMatch(
	text: string,
	position: number,
	matches: Map<InlineRule, RegExpExecArray | null>
): BestMatch | null {
	let best: BestMatch | null = null;
	RULES.forEach((rule) => {
		const { pattern } = rule;
		let match = matches.get(rule);
		if (match === undefined || (match && match.index < position)) {
			pattern.lastIndex = position;
			match = pattern.exec(text);
			matches.set(rule, match);
		}
		if (match && (best === null || match.index < best.match.index)) {
			best = { match, rule };
		}
	});
	return best;
}

// earliest match wins, rule order breaks ties; unmatched syntax (unclosed
// delimiters, unsupported markers) falls through as plain text
export function parseInline(text: string): InlineToken[] {
	const tokens: InlineToken[] = [];
	const matches = new Map<InlineRule, RegExpExecArray | null>();
	let position = 0;

	while (position < text.length) {
		const best = findEarliestMatch(text, position, matches);
		if (best === null) {
			tokens.push({ type: 'text', value: text.slice(position) });
			break;
		}

		const { match, rule } = best;
		if (match.index > position) {
			tokens.push({ type: 'text', value: text.slice(position, match.index) });
		}
		const result = rule.toResult(match);
		tokens.push(
			'token' in result
				? result.token
				: { type: result.emphasis, children: parseInline(result.content) }
		);
		position = match.index + result.length;
	}

	return tokens;
}

function inlineToPlainText(tokens: InlineToken[]): string {
	return tokens
		.map((token) => {
			if ('children' in token) return inlineToPlainText(token.children);
			return token.type === 'link' ? token.text : token.value;
		})
		.join('');
}

function blockToPlainText(block: Block): string {
	switch (block.type) {
		case 'blank':
			return '';
		case 'codeBlock':
			return block.code;
		case 'list':
			return block.items
				.map((item, index) => {
					const marker = block.ordered ? `${block.start + index}.` : '•';
					return `${marker} ${inlineToPlainText(parseInline(item))}`;
				})
				.join('\n');
		default:
			return inlineToPlainText(parseInline(block.content));
	}
}

// the message without its markers, for places that show text and not elements
export function toPlainText(source: string): string {
	return parseBlocks(source).map(blockToPlainText).join('\n');
}
