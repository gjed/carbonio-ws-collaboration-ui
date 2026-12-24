/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import React, { FC } from 'react';

import styled from '@emotion/styled';
import { Button, Container, Text, Tooltip } from '@zextras/carbonio-design-system';
import { useTranslation } from 'react-i18next';

import { IDLE_CHROME_ATTRIBUTE, useIsChromeVisible } from '../../../hooks/useIdleChrome';
import { fadeWhenIdle } from '../../../utils/styleUtils';

// Above the action bar, which takes the whole width of a narrow window
const ControlsContainer = styled(Container)<{ $isVisible: boolean }>`
	position: absolute;
	bottom: 6rem;
	left: 1rem;
	z-index: 39;
	border-radius: 0.5rem;
	cursor: default;
	${fadeWhenIdle}
`;

type TileZoomControlsProps = {
	scale: number;
	zoomIn: () => void;
	zoomOut: () => void;
	reset: () => void;
};

const TileZoomControls: FC<TileZoomControlsProps> = ({ scale, zoomIn, zoomOut, reset }) => {
	const [t] = useTranslation();
	const zoomOutLabel = t('meeting.zoom.zoomOut', 'Zoom out');
	const zoomInLabel = t('meeting.zoom.zoomIn', 'Zoom in');
	const resetLabel = t('meeting.zoom.reset', 'Reset zoom');

	const isVisible = useIsChromeVisible();

	// The buttons are never disabled: at the end of the range the pressed one would lose the focus
	return (
		<ControlsContainer
			data-testid="zoom_controls"
			background="text"
			orientation="horizontal"
			width="fit"
			height="fit"
			padding="0.25rem"
			gap="0.25rem"
			$isVisible={isVisible}
			{...IDLE_CHROME_ATTRIBUTE}
		>
			<Tooltip label={zoomOutLabel}>
				<Button
					type="ghost"
					color="gray6"
					icon="MinusOutline"
					aria-label={zoomOutLabel}
					onClick={zoomOut}
				/>
			</Tooltip>
			<Text color="gray6" aria-live="polite">{`${Math.round(scale * 100)}%`}</Text>
			<Tooltip label={zoomInLabel}>
				<Button
					type="ghost"
					color="gray6"
					icon="PlusOutline"
					aria-label={zoomInLabel}
					onClick={zoomIn}
				/>
			</Tooltip>
			<Tooltip label={resetLabel}>
				<Button
					type="ghost"
					color="gray6"
					icon="RefreshOutline"
					aria-label={resetLabel}
					onClick={reset}
				/>
			</Tooltip>
		</ControlsContainer>
	);
};

export default TileZoomControls;
