/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { ReactElement, useCallback, useEffect, useContext } from 'react';

import styled from '@emotion/styled';
import { Button, Container, Tooltip } from '@zextras/carbonio-design-system';
import { concat } from 'lodash';
import { useTranslation } from 'react-i18next';

import TilesBar from './TilesBar';
import { IDLE_CHROME_ATTRIBUTE, useIsChromeVisible } from '../../../hooks/useIdleChrome';
import useTilesOrder from '../../../hooks/useTilesOrder';
import { getMeetingCarouselVisibility } from '../../../store/selectors/ActiveMeetingSelectors';
import useStore from '../../../store/Store';
import { STREAM_TYPE, Subscription } from '../../../types/store/ActiveMeetingTypes';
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

const CinemaContainer = styled(Container)`
	min-width: 18.75rem;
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

	const { centralTile, carouselTiles } = useTilesOrder(meetingId!);

	const toggleCarousel = useCallback(() => {
		setIsCarouselVisible(!carouselIsVisible);
	}, [carouselIsVisible, setIsCarouselVisible]);

	useEffect(() => {
		if (!carouselIsVisible) {
			const subscription: Subscription = { userId: centralTile.userId, type: centralTile.type };
			setUpdateSubscription(meetingId!, [subscription]);
		}
	}, [carouselIsVisible, centralTile, meetingId, setUpdateSubscription]);

	return (
		<MainContainer orientation="horizontal">
			<CustomContainer>
				{!(carouselIsVisible && isChromeVisible) && <WhoIsSpeaking visibleTiles={[centralTile]} />}
				<WhoIsSpeaking visibleTiles={concat(carouselTiles, centralTile)} />
				<CinemaContainer data-testid="cinemaModeView">
					<Tile
						userId={centralTile?.userId}
						meetingId={meetingId}
						isScreenShare={centralTile?.type === STREAM_TYPE.SCREEN}
						fill
					/>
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
				{carouselIsVisible && <TilesBar carouselTiles={carouselTiles} centralTile={centralTile} />}
			</CarouselContainer>
		</MainContainer>
	);
};

export default CinemaMode;
