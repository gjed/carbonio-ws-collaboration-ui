/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import styled from '@emotion/styled';
import { Icon, Tooltip } from '@zextras/carbonio-design-system';
import { useTranslation } from 'react-i18next';

import { CodeColors, DARK_CODE_COLORS, LIGHT_CODE_COLORS, tokenStyles } from './codeColors';
import HighlightedCode from './HighlightedCode';
import { Block, InlineToken, parseBlocks, parseInline } from './markdownLite';
import useDarkReader from '../../../../hooks/useDarkReader';
import { BrowserUtils } from '../../../../utils/BrowserUtils';
import LazyCodeSnippetModal from '../footer/LazyCodeSnippetModal';

const MarkdownContainer = styled.div`
	max-width: 100%;
	user-select: text;
	word-break: break-word;
	line-height: 1.45;
	color: ${({ theme }): string => theme.palette.text.regular};

	p {
		margin: 0;
		white-space: pre-wrap;
		& + p {
			margin-top: 0.25rem;
		}
	}

	strong {
		font-weight: 700;
	}

	em {
		font-style: italic;
	}

	del {
		text-decoration: line-through;
	}

	a {
		color: ${({ theme }): string => theme.palette.info.regular};
		text-decoration: underline;
		&:hover {
			color: ${({ theme }): string => theme.palette.info.hover};
		}
		&:focus {
			color: ${({ theme }): string => theme.palette.info.focus};
		}
		&:active {
			color: ${({ theme }): string => theme.palette.info.active};
		}
	}

	code:not(pre code) {
		background: ${({ theme }): string => theme.palette.gray4.regular};
		border-radius: 0.1875rem;
		padding: 0.125rem 0.3125rem;
		font-family: 'Roboto Mono', 'Courier New', monospace;
		font-size: 0.85em;
	}

	blockquote {
		border-left: 0.1875rem solid ${({ theme }): string => theme.palette.gray3.regular};
		margin: 0.25rem 0;
		padding: 0.125rem 0 0.125rem 0.5rem;
		color: ${({ theme }): string => theme.palette.text.regular};
		opacity: 0.8;
		white-space: pre-wrap;
	}

	ul,
	ol {
		margin: 0.25rem 0;
		padding-left: 1.5rem;
	}

	li {
		margin: 0.125rem 0;
		white-space: pre-wrap;
	}
`;

const CodeBlockWrapper = styled.div<{ $colors: CodeColors }>`
	position: relative;
	margin: 0.375rem 0;
	border-radius: 0.375rem;
	overflow: hidden;
	background: ${({ $colors }): string => $colors.background};
	color: ${({ $colors }): string => $colors.text};
	${({ $colors }): string => tokenStyles($colors)}
`;

const CodeHeader = styled.div<{ $colors: CodeColors }>`
	display: flex;
	align-items: center;
	border-bottom: 1px solid ${({ $colors }): string => $colors.border};
	padding: 0.25rem 0.75rem;
	font-family: 'Roboto Mono', 'Courier New', monospace;
	font-size: 0.75rem;
	color: ${({ $colors }): string => $colors.muted};
`;

const CodeActions = styled.div`
	position: absolute;
	bottom: 0.375rem;
	right: 0.5rem;
	display: flex;
	align-items: center;
`;

const CodeButton = styled.button<{ $colors: CodeColors }>`
	opacity: 0;
	transition: opacity 150ms ease;
	background: ${({ $colors }): string => $colors.background};
	border: none;
	cursor: pointer;
	display: flex;
	align-items: center;
	padding: 0.25rem;
	border-radius: 0.25rem;

	&:hover {
		background: ${({ $colors }): string => $colors.border};
	}

	${CodeBlockWrapper}:hover &,
	&:focus-visible {
		opacity: 1;
	}
`;

const CopiedLabel = styled.span<{ $colors: CodeColors }>`
	font-family: 'Roboto Mono', 'Courier New', monospace;
	font-size: 0.75rem;
	color: ${({ $colors }): string => $colors.addition};
	background: ${({ $colors }): string => $colors.background};
	padding: 0.25rem 0.375rem;
	border-radius: 0.25rem;
`;

const StyledPre = styled.pre`
	margin: 0;
	padding: 0.75rem 1rem;
	font-family: 'Roboto Mono', 'Courier New', monospace;
	font-size: 0.8125rem;
	line-height: 1.5;
	white-space: pre;
	word-break: normal;
	overflow-x: auto;
	tab-size: 4;
`;

type CodeBlockProps = {
	language: string;
	info?: string;
	code: string;
	hideOpen?: boolean;
};

const CodeBlock: FC<CodeBlockProps> = ({ language, info, code, hideOpen }) => {
	const [t] = useTranslation();
	const copyCodeLabel = t('action.copyCode', 'Copy code');
	const codeCopiedLabel = t('feedback.codeCopied', 'Copied!');

	const openCodeLabel = t('action.openCode', 'Open');

	const [isOpen, setIsOpen] = useState(false);
	const snippet = useMemo(() => ({ language, code }), [language, code]);

	const { darkReaderStatus } = useDarkReader();
	const colors = darkReaderStatus ? DARK_CODE_COLORS : LIGHT_CODE_COLORS;

	const [copied, setCopied] = useState(false);
	const resetTimer = useRef<ReturnType<typeof setTimeout>>();

	useEffect(() => (): void => clearTimeout(resetTimer.current), []);

	const handleCopy = useCallback(
		(e: React.MouseEvent<HTMLButtonElement>): void => {
			e.stopPropagation();
			navigator.clipboard
				?.writeText(code)
				.then(() => {
					setCopied(true);
					clearTimeout(resetTimer.current);
					resetTimer.current = setTimeout(() => setCopied(false), 2000);
				})
				.catch(() => undefined);
		},
		[code]
	);

	const handleOpen = useCallback((e: React.MouseEvent<HTMLButtonElement>): void => {
		e.stopPropagation();
		setIsOpen(true);
	}, []);

	return (
		<CodeBlockWrapper $colors={colors}>
			<CodeHeader $colors={colors}>
				<span>{[language || 'code', info].filter(Boolean).join(' ')}</span>
			</CodeHeader>
			<StyledPre>
				<HighlightedCode language={language} code={code} />
			</StyledPre>
			<CodeActions>
				{/* Monaco does not support mobile browsers */}
				{!hideOpen && !BrowserUtils.isMobile() && (
					<Tooltip label={openCodeLabel}>
						<CodeButton
							$colors={colors}
							onClick={handleOpen}
							type="button"
							aria-label={openCodeLabel}
						>
							<Icon icon="ExpandOutline" size="small" color={colors.muted} />
						</CodeButton>
					</Tooltip>
				)}
				{copied ? (
					<CopiedLabel $colors={colors}>{codeCopiedLabel}</CopiedLabel>
				) : (
					<Tooltip label={copyCodeLabel}>
						<CodeButton
							$colors={colors}
							onClick={handleCopy}
							type="button"
							aria-label={copyCodeLabel}
						>
							<Icon icon="Copy" size="small" color={colors.muted} />
						</CodeButton>
					</Tooltip>
				)}
			</CodeActions>
			{isOpen && <LazyCodeSnippetModal snippet={snippet} onClose={(): void => setIsOpen(false)} />}
		</CodeBlockWrapper>
	);
};

function renderInline(tokens: InlineToken[]): React.ReactNode {
	return [...tokens.entries()].map(([index, token]) => {
		const key = `${token.type}-${index}`;
		switch (token.type) {
			case 'text':
				return token.value;
			case 'literal':
				return <span key={key}>{token.value}</span>;
			case 'code':
				return <code key={key}>{token.value}</code>;
			case 'link':
				return (
					<a
						key={key}
						href={token.href}
						title={token.href}
						target="_blank"
						rel="noopener noreferrer"
						onClick={(e): void => e.stopPropagation()}
					>
						{token.text}
					</a>
				);
			case 'strong':
				return <strong key={key}>{renderInline(token.children)}</strong>;
			case 'em':
				return <em key={key}>{renderInline(token.children)}</em>;
			case 'del':
				return <del key={key}>{renderInline(token.children)}</del>;
			default:
				return null;
		}
	});
}

type MarkdownMessageProps = {
	text: string;
	hideOpenCode?: boolean;
};

const MarkdownMessage: FC<MarkdownMessageProps> = ({ text, hideOpenCode }) => {
	const blocks = useMemo(() => parseBlocks(text), [text]);

	const renderBlock = useCallback(
		(block: Block, index: number): React.ReactNode => {
			const key = `${block.type}-${index}`;
			switch (block.type) {
				case 'paragraph':
					return <p key={key}>{renderInline(parseInline(block.content))}</p>;
				case 'blank':
					return <br key={key} />;
				case 'quote':
					return <blockquote key={key}>{renderInline(parseInline(block.content))}</blockquote>;
				case 'list': {
					const items = [...block.items.entries()].map(([itemIndex, item]) => (
						<li key={`item-${itemIndex}`}>{renderInline(parseInline(item))}</li>
					));
					return block.ordered ? (
						<ol key={key} start={block.start}>
							{items}
						</ol>
					) : (
						<ul key={key}>{items}</ul>
					);
				}
				case 'codeBlock':
					return (
						<CodeBlock
							key={key}
							language={block.language}
							info={block.info}
							code={block.code}
							hideOpen={hideOpenCode}
						/>
					);
				default:
					return null;
			}
		},
		[hideOpenCode]
	);

	return (
		<MarkdownContainer>{blocks.map((block, index) => renderBlock(block, index))}</MarkdownContainer>
	);
};

export default MarkdownMessage;
