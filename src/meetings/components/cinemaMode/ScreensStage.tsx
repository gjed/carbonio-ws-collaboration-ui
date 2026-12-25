/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { ReactElement } from 'react';

import styled from '@emotion/styled';
import { Button, Container, Tooltip } from '@zextras/carbonio-design-system';
import { map, size } from 'lodash';
import { useTranslation } from 'react-i18next';

import { IDLE_CHROME_ATTRIBUTE, useIsChromeVisible } from '../../../hooks/useIdleChrome';
import { ScreensStageData } from '../../../hooks/useScreensStage';
import { fadeWhenIdle } from '../../../utils/styleUtils';
import Tile from '../tile/Tile';

// Every screen takes two tracks, so a last row which is not full can be centered
const StageGrid = styled.div<{ $rows: number; $columns: number }>`
	display: grid;
	gap: 8px;
	width: 100%;
	height: 100%;
	grid-template-rows: repeat(${({ $rows }): number => $rows}, minmax(0, 1fr));
	grid-template-columns: repeat(${({ $columns }): number => $columns * 2}, minmax(0, 1fr));
`;

const StageCell = styled.div`
	grid-column: span 2;
	min-width: 0;
	&& > * {
		min-width: 0;
	}
`;

// Between the recording label and the action bar, clear of the toggles of the sidebar and of the strip
const PaginationContainer = styled(Container)<{ $isVisible: boolean }>`
	position: absolute;
	top: 3.25rem;
	left: 50%;
	transform: translateX(-50%);
	z-index: 39;
	${fadeWhenIdle}
`;

type ScreensStageProps = ScreensStageData & {
	meetingId: string;
};

const ScreensStage = ({
	meetingId,
	screens,
	rows,
	columns,
	pagination: { prevButton, nextButton, showPaginationButtons }
}: ScreensStageProps): ReactElement => {
	const [t] = useTranslation();
	const scrollUpLabel = t('tooltip.scrollUp', 'Scroll up');
	const scrollDownLabel = t('tooltip.scrollDown', 'Scroll down');
	const topLabel = t('tooltip.topOfList', 'Top of list');
	const bottomLabel = t('tooltip.bottomOfList', 'Bottom of list');

	const isChromeVisible = useIsChromeVisible();

	const screensInLastRow = size(screens) % columns;
	const firstOfLastRow = size(screens) - screensInLastRow;

	return (
		<>
			<StageGrid data-testid="screensStage" $rows={rows} $columns={columns}>
				{map(screens, ({ userId }, index) => (
					<StageCell
						key={`stage-${userId}`}
						style={
							index === firstOfLastRow
								? { gridColumn: `${columns - screensInLastRow + 1} / span 2` }
								: undefined
						}
					>
						<Tile userId={userId} meetingId={meetingId} isScreenShare fill />
					</StageCell>
				))}
			</StageGrid>
			{showPaginationButtons && (
				<PaginationContainer
					data-testid="stagePagination"
					orientation="horizontal"
					width="fit"
					height="fit"
					gap="0.5rem"
					$isVisible={isChromeVisible}
					{...IDLE_CHROME_ATTRIBUTE}
				>
					<Tooltip label={prevButton.disabled ? topLabel : scrollUpLabel}>
						<Button
							labelColor="gray6"
							backgroundColor="text"
							icon="ChevronUpOutline"
							size="large"
							onClick={prevButton.onClick}
							disabled={prevButton.disabled}
						/>
					</Tooltip>
					<Tooltip label={nextButton.disabled ? bottomLabel : scrollDownLabel}>
						<Button
							labelColor="gray6"
							backgroundColor="text"
							icon="ChevronDownOutline"
							size="large"
							onClick={nextButton.onClick}
							disabled={nextButton.disabled}
						/>
					</Tooltip>
				</PaginationContainer>
			)}
		</>
	);
};

export default ScreensStage;
