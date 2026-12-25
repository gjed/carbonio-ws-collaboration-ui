/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { ReactElement, useContext, useEffect, useMemo, useRef } from 'react';

import styled from '@emotion/styled';
import { Button, Container, Tooltip } from '@zextras/carbonio-design-system';
import { concat, map, size } from 'lodash';
import { useTranslation } from 'react-i18next';

import useContainerDimensions from '../../../hooks/useContainerDimensions';
import usePagination from '../../../hooks/usePagination';
import useStore from '../../../store/Store';
import { STREAM_TYPE, TileData } from '../../../types/store/ActiveMeetingTypes';
import { RouterContext } from '../../contexts/routerContext';
import Tile from '../tile/Tile';
import WhoIsSpeaking from '../whoIsSpeaking/WhoIsSpeaking';

// The action bar lies over the bottom of the strip, which has to end above it
const ACTION_BAR_SPACE = '6rem';

const TilesBarContainer = styled(Container)`
	padding: 3.25rem 1rem calc(${ACTION_BAR_SPACE} + 2.25rem);
	position: relative;
`;

const TileContainer = styled(Container)`
	gap: 1rem;
`;

const ButtonUpContainer = styled(Container)`
	position: absolute;
	top: 1rem;
	width: calc(100% - 1rem);
`;

const ButtonDownContainer = styled(Container)`
	position: absolute;
	bottom: ${ACTION_BAR_SPACE};
	width: calc(100% - 1rem);
	z-index: 100;
`;

type TilesBarProps = {
	carouselTiles: TileData[];
	// The tiles visible outside the strip
	mainTiles: TileData[];
	// The tiles outside the strip which need their stream
	subscribedTiles: TileData[];
};

const TilesBar = ({ carouselTiles, mainTiles, subscribedTiles }: TilesBarProps): ReactElement => {
	const { meetingId } = useContext(RouterContext);

	const [t] = useTranslation();
	const scrollUpLabel = t('tooltip.scrollUp', 'Scroll up');
	const scrollDownLabel = t('tooltip.scrollDown', 'Scroll down');
	const topLabel = t('tooltip.topOfList', 'Top of list');
	const bottomLabel = t('tooltip.bottomOfList', 'Bottom of list');

	const setUpdateSubscription = useStore((store) => store.setUpdateSubscription);

	const tilesContainerRef = useRef<HTMLDivElement>(null);

	const dimensions = useContainerDimensions(tilesContainerRef);

	const totalTiles = useMemo(() => size(carouselTiles), [carouselTiles]);

	const tilesForPage = useMemo(() => {
		const tileHeight = (dimensions.width / 16) * 9 + 20;
		return Math.floor(dimensions.height / tileHeight);
	}, [dimensions]);

	const {
		rowIndex: index,
		prevButton,
		nextButton,
		showPaginationButtons
	} = usePagination(totalTiles, tilesForPage, Math.min(3, tilesForPage));

	const tilesDataToRender = useMemo(
		() => carouselTiles.slice(index, index + tilesForPage),
		[carouselTiles, index, tilesForPage]
	);

	const tilesToRender = useMemo(
		() =>
			map(tilesDataToRender, (tile) => (
				<Tile
					key={`tile-${tile.userId}/${tile.type}`}
					userId={tile.userId}
					meetingId={meetingId}
					isScreenShare={tile.type === STREAM_TYPE.SCREEN}
				/>
			)),
		[meetingId, tilesDataToRender]
	);

	// Subscribe tiles' stream as soon as the strip is measured. A low window has no room for the tiles of
	// the strip, but the main ones still need their stream.
	const isMeasured = dimensions.width > 0;
	useEffect(() => {
		if (isMeasured) {
			const subscriptions = map(concat(tilesDataToRender, subscribedTiles), (value) => ({
				userId: value.userId,
				type: value.type
			}));
			setUpdateSubscription(meetingId!, subscriptions);
		}
	}, [isMeasured, tilesDataToRender, subscribedTiles, meetingId, setUpdateSubscription]);

	return (
		<TilesBarContainer mainAlignment="space-between">
			<WhoIsSpeaking
				visibleTiles={concat(tilesDataToRender, mainTiles)}
				customStyle="left: -10rem"
			/>
			{showPaginationButtons && (
				<ButtonUpContainer width="fill" height="fit">
					<Tooltip label={prevButton.disabled ? topLabel : scrollUpLabel} placement="left">
						<Button
							labelColor="gray6"
							backgroundColor="text"
							icon="ChevronUpOutline"
							size="large"
							width="fill"
							onClick={prevButton.onClick}
							disabled={prevButton.disabled}
						/>
					</Tooltip>
				</ButtonUpContainer>
			)}
			<TileContainer ref={tilesContainerRef}>{tilesToRender}</TileContainer>
			{showPaginationButtons && (
				<ButtonDownContainer width="fill" height="fit">
					<Tooltip label={nextButton.disabled ? bottomLabel : scrollDownLabel} placement="left">
						<Button
							labelColor="gray6"
							backgroundColor="text"
							icon="ChevronDownOutline"
							size="large"
							width="fill"
							onClick={nextButton.onClick}
							disabled={nextButton.disabled}
						/>
					</Tooltip>
				</ButtonDownContainer>
			)}
		</TilesBarContainer>
	);
};

export default TilesBar;
