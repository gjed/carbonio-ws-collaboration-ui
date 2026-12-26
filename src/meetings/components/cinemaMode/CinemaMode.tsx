/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { ReactElement, useCallback, useEffect, useContext, useMemo, useRef } from 'react';

import styled from '@emotion/styled';
import { Button, Container, Tooltip } from '@zextras/carbonio-design-system';
import { compact, concat, filter, map, unionBy } from 'lodash';
import { useTranslation } from 'react-i18next';

import ScreensStage from './ScreensStage';
import TilesBar from './TilesBar';
import { IDLE_CHROME_ATTRIBUTE, useIsChromeVisible } from '../../../hooks/useIdleChrome';
import usePiPWindow from '../../../hooks/usePipWindow';
import useScreensStage from '../../../hooks/useScreensStage';
import useTilesOrder from '../../../hooks/useTilesOrder';
import { getMeetingCarouselVisibility } from '../../../store/selectors/ActiveMeetingSelectors';
import useStore from '../../../store/Store';
import { STREAM_TYPE } from '../../../types/store/ActiveMeetingTypes';
import { fadeWhenIdle } from '../../../utils/styleUtils';
import { RouterContext } from '../../contexts/routerContext';
import { MeetingViewProps } from '../../views/MeetingSkeleton';
import Tile from '../tile/Tile';
import WhoIsSpeaking from '../whoIsSpeaking/WhoIsSpeaking';

const MainContainer = styled(Container)`
	position: relative;
`;

const CustomContainer = styled(Container)`
	overflow: hidden;
	position: relative;
`;

// The open strip lies over the main area, so the stage has to end before it: same width as CarouselContainer
const CinemaContainer = styled(Container)<{ $hasStripSpace: boolean }>`
	min-width: 18.75rem;
	${({ $hasStripSpace }): string | false =>
		$hasStripSpace && 'padding-right: clamp(10.375rem, 35%, 18.75rem);'}
`;

const CarouselContainer = styled(Container)<{ $isVisible: boolean }>`
	position: absolute;
	top: 0;
	right: 0;
	z-index: 10;
	${fadeWhenIdle}
`;

const ChangeSidebarStatusButton = styled.div`
	position: absolute;
	left: -2.25rem;
	top: calc(50% - (15.09375rem / 2));
	z-index: 39;
`;

const SidebarButton = styled(Button)`
	width: 2.25rem;
	height: 15rem;
`;

const CinemaMode = ({ children }: MeetingViewProps): ReactElement => {
	const { meetingId } = useContext(RouterContext);

	const isChromeVisible = useIsChromeVisible();
	const carouselIsVisible = useStore(getMeetingCarouselVisibility);
	const setIsCarouselVisible = useStore((store) => store.setIsCarouseVisible);
	const setUpdateSubscription = useStore((store) => store.setUpdateSubscription);

	const [t] = useTranslation();
	const collapseCarouselLabel = t(
		'meeting.collapseParticipantsMeetingTooltip',
		'Collapse participants list'
	);
	const expandCarouselLabel = t(
		'meeting.expandParticipantsListTooltip',
		'Expand participants list'
	);

	const cinemaContainerRef = useRef<HTMLDivElement>(null);
	const { centralTile, carouselTiles } = useTilesOrder(meetingId!);
	const stage = useScreensStage(meetingId!, cinemaContainerRef);
	const stageScreens = stage?.screens;

	const mainTiles = useMemo(
		() => stageScreens ?? compact([centralTile]),
		[centralTile, stageScreens]
	);
	// The picture-in-picture window shows the central tile, which can be on another page of the stage
	const { pipWindow } = usePiPWindow();
	const subscribedTiles = useMemo(
		() =>
			pipWindow
				? unionBy(mainTiles, compact([centralTile]), ({ userId, type }) => `${userId}-${type}`)
				: mainTiles,
		[centralTile, mainTiles, pipWindow]
	);
	const hasStage = !!stage;
	const stripTiles = useMemo(
		() =>
			hasStage
				? filter(
						compact([centralTile, ...carouselTiles]),
						(tile) => tile.type !== STREAM_TYPE.SCREEN
					)
				: carouselTiles,
		[carouselTiles, centralTile, hasStage]
	);

	const toggleCarousel = useCallback(() => {
		setIsCarouselVisible(!carouselIsVisible);
	}, [carouselIsVisible, setIsCarouselVisible]);

	useEffect(() => {
		if (!carouselIsVisible) {
			setUpdateSubscription(
				meetingId!,
				map(subscribedTiles, ({ userId, type }) => ({ userId, type }))
			);
		}
	}, [carouselIsVisible, meetingId, setUpdateSubscription, subscribedTiles]);

	return (
		<MainContainer orientation="horizontal">
			<CustomContainer>
				{!(carouselIsVisible && isChromeVisible) && <WhoIsSpeaking visibleTiles={mainTiles} />}
				<WhoIsSpeaking visibleTiles={concat(stripTiles, mainTiles)} />
				<CinemaContainer
					data-testid="cinemaModeView"
					ref={cinemaContainerRef}
					$hasStripSpace={hasStage && !!carouselIsVisible}
				>
					{stage ? (
						<ScreensStage meetingId={meetingId!} {...stage} />
					) : (
						<Tile
							userId={centralTile?.userId}
							meetingId={meetingId}
							isScreenShare={centralTile?.type === STREAM_TYPE.SCREEN}
							fill
						/>
					)}
				</CinemaContainer>
				{children}
			</CustomContainer>
			<CarouselContainer
				width={carouselIsVisible ? '35%' : '0'}
				minWidth={carouselIsVisible ? '10.375rem' : '0'}
				maxWidth="18.75rem"
				data-testid="participantStrip"
				$isVisible={isChromeVisible}
				{...IDLE_CHROME_ATTRIBUTE}
			>
				<ChangeSidebarStatusButton>
					<Tooltip
						label={carouselIsVisible ? collapseCarouselLabel : expandCarouselLabel}
						placement="left"
					>
						<SidebarButton
							labelColor="gray6"
							backgroundColor="text"
							icon={carouselIsVisible ? 'ChevronRightOutline' : 'ChevronLeftOutline'}
							onClick={toggleCarousel}
							size="large"
						/>
					</Tooltip>
				</ChangeSidebarStatusButton>
				{carouselIsVisible && (
					<TilesBar
						carouselTiles={stripTiles}
						mainTiles={mainTiles}
						subscribedTiles={subscribedTiles}
					/>
				)}
			</CarouselContainer>
		</MainContainer>
	);
};

export default CinemaMode;
