/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import styled from '@emotion/styled';
import { Container, Modal, Select, Spinner, Text } from '@zextras/carbonio-design-system';
import { useTranslation } from 'react-i18next';

import type { CodeEditor } from './codeEditor';
import { CodeSnippet, SNIPPET_LANGUAGES, snippetToFile } from './codeSnippet';
import { MESSAGE_CHAR_LIMIT } from '../../../../constants/messageConstants';
import useDarkReader from '../../../../hooks/useDarkReader';
import { buildFence } from '../messageBubbles/markdownLite';

const EditorContainer = styled.div`
	position: relative;
	width: 100%;
	height: 50vh;
	border: 1px solid ${({ theme }): string => theme.palette.gray2.regular};
	box-sizing: border-box;
	text-align: left;
`;

const EditorPlaceholder = styled(Container)`
	position: absolute;
	inset: 0;
`;

type CodeSnippetModalProps = {
	snippet: CodeSnippet;
	onClose: (snippet: CodeSnippet) => void;
	// without onSend the dialog only shows the snippet
	onSend?: (message: string) => void;
	onAttach?: (file: File) => void;
};

const CodeSnippetModal: FC<CodeSnippetModalProps> = ({ snippet, onClose, onSend, onAttach }) => {
	const [t] = useTranslation();
	const insertTitle = t('codeSnippet.insertTitle', 'Insert code');
	const viewTitle = t('codeSnippet.viewTitle', 'Code');
	const languageLabel = t('codeSnippet.language', 'Language');
	const plainTextLabel = t('codeSnippet.plainText', 'Plain text');
	const editorLabel = t('codeSnippet.editor', 'Code editor');
	const loadErrorLabel = t(
		'codeSnippet.loadError',
		'The code editor could not be loaded. Reload the page and try again.'
	);
	const tooLongLabel = t(
		'codeSnippet.tooLong',
		`The snippet is over the limit of ${MESSAGE_CHAR_LIMIT} characters.`,
		{ limit: MESSAGE_CHAR_LIMIT }
	);
	const attachHintLabel = t('codeSnippet.attachHint', 'Attach it as a file to send all of it.');
	const attachLabel = t('codeSnippet.attach', 'Attach as file');
	const sendLabel = t('codeSnippet.send', 'Send');
	const closeLabel = t('action.close', 'Close');

	const { darkReaderStatus } = useDarkReader();

	const readOnly = onSend === undefined;
	const [code, setCode] = useState(snippet.code);
	const [language, setLanguage] = useState(snippet.language);
	const [editor, setEditor] = useState<CodeEditor>();
	const [loadFailed, setLoadFailed] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		let isClosed = false;
		let createdEditor: CodeEditor | undefined;
		import(/* webpackChunkName: "codeEditor" */ './codeEditor')
			.then(({ createCodeEditor }) => {
				if (isClosed || !containerRef.current) return;
				createdEditor = createCodeEditor(containerRef.current, {
					code: snippet.code,
					readOnly,
					ariaLabel: editorLabel,
					onChange: setCode
				});
				setEditor(createdEditor);
			})
			.catch(() => {
				if (!isClosed) setLoadFailed(true);
			});
		return (): void => {
			isClosed = true;
			createdEditor?.dispose();
		};
	}, [snippet.code, readOnly, editorLabel]);

	useEffect(() => editor?.setLanguage(language), [editor, language]);

	useEffect(() => editor?.setDarkTheme(darkReaderStatus), [editor, darkReaderStatus]);

	const languageItems = useMemo(
		() => [{ label: plainTextLabel, value: '' }, ...SNIPPET_LANGUAGES],
		[plainTextLabel]
	);

	const message = useMemo(() => buildFence(language, code), [language, code]);
	const isTooLong = message.length > MESSAGE_CHAR_LIMIT;
	const sendsFile = isTooLong && onAttach !== undefined;

	const viewTitleWithLanguage = language ? `${viewTitle} (${language})` : viewTitle;

	const handleClose = useCallback(() => onClose({ language, code }), [onClose, language, code]);

	const handleConfirm = useCallback(() => {
		if (sendsFile) {
			onAttach(snippetToFile({ language, code }));
		} else {
			onSend?.(message);
		}
	}, [sendsFile, onAttach, language, code, onSend, message]);

	return (
		<Modal
			open
			size="large"
			title={readOnly ? viewTitleWithLanguage : insertTitle}
			showCloseIcon
			closeIconTooltip={closeLabel}
			onClose={handleClose}
			hideFooter={readOnly}
			confirmLabel={sendsFile ? attachLabel : sendLabel}
			confirmDisabled={!/\S/.test(code) || (isTooLong && !sendsFile)}
			onConfirm={handleConfirm}
			// the events of a portal reach the message that opened the dialog
			onClick={(e): void => e.stopPropagation()}
			// without these the browser leaves the page to open a dropped file
			onDragOver={(e): void => e.preventDefault()}
			onDrop={(e): void => e.preventDefault()}
		>
			<Container gap="0.5rem" crossAlignment="flex-start">
				{!readOnly && (
					<Select
						label={languageLabel}
						items={languageItems}
						selection={languageItems.find(({ value }) => value === language) ?? languageItems[0]}
						onChange={(value): void => setLanguage(value ?? '')}
						dropdownMaxHeight="15rem"
					/>
				)}
				<EditorContainer>
					<div ref={containerRef} style={{ height: '100%' }} data-testid="codeEditor" />
					{!editor && (
						<EditorPlaceholder>
							{loadFailed ? (
								<Text color="error">{loadErrorLabel}</Text>
							) : (
								<Spinner color="primary" />
							)}
						</EditorPlaceholder>
					)}
				</EditorContainer>
				{!readOnly && (
					<Container orientation="horizontal" mainAlignment="space-between" gap="1rem">
						<Text size="small" color="error" overflow="break-word" role="status">
							{isTooLong && [tooLongLabel, sendsFile && attachHintLabel].filter(Boolean).join(' ')}
						</Text>
						<Text size="small" color={isTooLong ? 'error' : 'secondary'}>
							{`${message.length} / ${MESSAGE_CHAR_LIMIT}`}
						</Text>
					</Container>
				)}
			</Container>
		</Modal>
	);
};

export default CodeSnippetModal;
