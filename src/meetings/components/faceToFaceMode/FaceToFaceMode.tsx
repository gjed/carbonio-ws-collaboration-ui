/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import React, { ReactElement, useContext, useEffect, useMemo } from 'react';

import styled from '@emotion/styled';
import { Container, Text } from '@zextras/carbonio-design-system';
import { useTranslation } from 'react-i18next';

import { getCentralTileData } from '../../../store/selectors/MeetingSelectors';
import { getUserId } from '../../../store/selectors/SessionSelectors';
import useStore from '../../../store/Store';
import { STREAM_TYPE, Subscription } from '../../../types/store/ActiveMeetingTypes';
import { RouterContext } from '../../contexts/routerContext';
import { MeetingViewProps } from '../../views/MeetingSkeleton';
import Tile from '../tile/Tile';

const FaceToFace = styled(Container)`
	position: relative;
`;

const MyStreamContainer = styled(Container)`
	position: absolute;
	top: 1rem;
	right: 1rem;
	transition: opacity 200ms linear;
	border-radius: 0.5rem;
	z-index: 10;
	&:hover {
		opacity: 0;
	}
	box-shadow: 0 0 0.625rem rgba(0, 0, 0, 0.3);
`;

const FaceToFaceMode = ({ children }: MeetingViewProps): ReactElement => {
	const { meetingId } = useContext(RouterContext);

	const [t] = useTranslation();
	const waitingParticipants = t(
		'meeting.waitingParticipants',
		'Waiting for participants to join...'
	);

	const centralTile = useStore((store) => getCentralTileData(store, meetingId!));

	const localId = useStore(getUserId);
	const setUpdateSubscription = useStore((store) => store.setUpdateSubscription);

	useEffect(() => {
		if (centralTile) {
			const subscription: Subscription = { userId: centralTile.userId, type: centralTile.type };
			setUpdateSubscription(meetingId!, [subscription]);
		}
	}, [centralTile, meetingId, setUpdateSubscription]);

	const centralContentToDisplay = useMemo(
		() =>
			centralTile ? (
				<Tile
					userId={centralTile.userId}
					meetingId={meetingId}
					isScreenShare={centralTile.type === STREAM_TYPE.SCREEN}
					fill
				/>
			) : (
				<Text color="gray6" size="large">
					{waitingParticipants}
				</Text>
			),
		[centralTile, meetingId, waitingParticipants]
	);

	return (
		<FaceToFace data-testid="faceToFaceModeView">
			<MyStreamContainer
				data-testid="myStreamContainer"
				width="30%"
				maxWidth="25rem"
				height="fit"
				background={'secondary'}
			>
				<Tile userId={localId} meetingId={meetingId} />
			</MyStreamContainer>
			{centralContentToDisplay}
			{children}
		</FaceToFace>
	);
};
export default FaceToFaceMode;
