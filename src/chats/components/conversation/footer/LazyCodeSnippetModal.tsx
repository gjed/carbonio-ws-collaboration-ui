/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { ComponentProps, FC, lazy, Suspense } from 'react';

import { Modal, Text } from '@zextras/carbonio-design-system';
import { useTranslation } from 'react-i18next';

import type CodeSnippetModal from './CodeSnippetModal';

type CodeSnippetModalProps = ComponentProps<typeof CodeSnippetModal>;

const UnavailableModal: FC<CodeSnippetModalProps> = ({ snippet, onClose }) => {
	const [t] = useTranslation();
	return (
		<Modal
			open
			title={t('codeSnippet.viewTitle', 'Code')}
			showCloseIcon
			closeIconTooltip={t('action.close', 'Close')}
			onClose={(): void => onClose(snippet)}
			hideFooter
			onClick={(e): void => e.stopPropagation()}
		>
			<Text overflow="break-word">
				{t(
					'codeSnippet.loadError',
					'The code editor could not be loaded. Reload the page and try again.'
				)}
			</Text>
		</Modal>
	);
};

// a tab left open during an update asks for files that are gone: without the
// catch, the error would unmount the whole chat
const LoadedModal = lazy(() =>
	import(/* webpackChunkName: "codeSnippetModal" */ './CodeSnippetModal').catch(() => ({
		default: UnavailableModal
	}))
);

const LazyCodeSnippetModal: FC<CodeSnippetModalProps> = (props) => (
	<Suspense fallback={null}>
		<LoadedModal {...props} />
	</Suspense>
);

export default LazyCodeSnippetModal;
