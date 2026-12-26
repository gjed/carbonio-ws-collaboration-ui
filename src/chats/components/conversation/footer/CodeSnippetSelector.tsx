/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { FC, useCallback, useState } from 'react';

import styled from '@emotion/styled';
import { Button, Tooltip } from '@zextras/carbonio-design-system';
import { useTranslation } from 'react-i18next';

import { CodeSnippet } from './codeSnippet';
import LazyCodeSnippetModal from './LazyCodeSnippetModal';
import useLoadFiles from '../../../../hooks/useLoadFiles';
import { getAttribute, getUserId } from '../../../../store/selectors/SessionSelectors';
import { getIsUserGuest } from '../../../../store/selectors/UsersSelectors';
import useStore from '../../../../store/Store';
import { BrowserUtils } from '../../../../utils/BrowserUtils';

const SnippetButton = styled(Button)<{ alt?: string }>``;

const EMPTY_SNIPPET: CodeSnippet = { language: '', code: '' };

type CodeSnippetSelectorProps = {
	roomId: string;
	sendText: (message: string) => void;
};

const CodeSnippetSelector: FC<CodeSnippetSelectorProps> = ({ roomId, sendText }) => {
	const [t] = useTranslation();
	const insertCodeLabel = t('tooltip.insertCode', 'Insert code');

	const isUserGuest = useStore((store) => getIsUserGuest(store, getUserId(store) ?? ''));
	const attachmentUpload = useStore((store) => getAttribute(store, 'attachmentUploadEnabled'));
	const loadFiles = useLoadFiles(roomId);

	const [isOpen, setIsOpen] = useState(false);
	// a dialog closed by mistake opens again with the same code
	const [snippet, setSnippet] = useState(EMPTY_SNIPPET);

	const closeAndKeep = useCallback((closedSnippet: CodeSnippet) => {
		setSnippet(closedSnippet);
		setIsOpen(false);
	}, []);

	const handleSend = useCallback(
		(message: string) => {
			sendText(message);
			closeAndKeep(EMPTY_SNIPPET);
		},
		[sendText, closeAndKeep]
	);

	const handleAttach = useCallback(
		(file: File) => {
			loadFiles([file]);
			closeAndKeep(EMPTY_SNIPPET);
		},
		[loadFiles, closeAndKeep]
	);

	// Monaco does not support mobile browsers
	if (BrowserUtils.isMobile()) return null;

	return (
		<>
			<Tooltip label={insertCodeLabel}>
				<SnippetButton
					color="secondary"
					type="ghost"
					size="large"
					icon="CodeOutline"
					alt={insertCodeLabel}
					onClick={(): void => setIsOpen(true)}
				/>
			</Tooltip>
			{isOpen && (
				<LazyCodeSnippetModal
					snippet={snippet}
					onClose={closeAndKeep}
					onSend={handleSend}
					onAttach={attachmentUpload && !isUserGuest ? handleAttach : undefined}
				/>
			)}
		</>
	);
};

export default CodeSnippetSelector;
