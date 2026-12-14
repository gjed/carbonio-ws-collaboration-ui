/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useCallback, useEffect, useRef } from 'react';

import { CreateSnackbarFn, useSnackbar } from '@zextras/carbonio-design-system';
import { find, findKey, size } from 'lodash';
import { useTranslation } from 'react-i18next';

import useEventListener, {
	EventName,
	MeetingWaitingParticipantClashedEvent
} from './useEventListener';
import usePiPWindow from './usePipWindow';
import useRouting from './useRouting';
import { PAGE_INFO_TYPE } from '../meetings/contexts/routerContext';
import { getMeetingByMeetingId, leaveMeetingOnPageLeave } from '../network';
import useTiles from './useTiles';
import { getMeetingViewSelected } from '../store/selectors/ActiveMeetingSelectors';
import {
	getMediaConnectionState,
	getMediaParticipants
} from '../store/selectors/MeetingMediaSelectors';
import {
	getMeetingActiveByMeetingId,
	getMeetingParticipants,
	getRoomIdByMeetingId
} from '../store/selectors/MeetingSelectors';
import { getRoomTypeSelector } from '../store/selectors/RoomsSelectors';
import useStore from '../store/Store';
import { MeetingViewType, STREAM_TYPE } from '../types/store/ActiveMeetingTypes';
import { MediaConnectionState } from '../types/store/MeetingMediaTypes';
import { MeetingParticipantMap } from '../types/store/MeetingTypes';
import { RoomType } from '../types/store/RoomTypes';
import { BrowserUtils } from '../utils/BrowserUtils';
import { getAutomaticPin, getSharedScreens } from '../utils/MeetingsUtils';

const useGeneralMeetingControls = (meetingId: string): void => {
	const [t] = useTranslation();
	const mutedByModerator = t(
		'snackbar.mutedByModerator',
		"You've been muted by a moderator, unmute yourself to speak"
	);
	const okLabel = t('action.ok', 'Ok');
	const connectionReestablishedLabel = t(
		'feedback.connectionReestabilished',
		'Connection re-established, meeting can continue without interruption.'
	);

	const isMeetingActive = useStore((store) => getMeetingActiveByMeetingId(store, meetingId));
	const meetingParticipants: MeetingParticipantMap | undefined = useStore((store) =>
		getMeetingParticipants(store, meetingId)
	);
	const mediaParticipants = useStore((store) => getMediaParticipants(store, meetingId));
	const mediaConnectionState = useStore(getMediaConnectionState);
	const meetingViewSelected = useStore(getMeetingViewSelected);
	const joinScreenChecked = useRef(false);
	const setPinnedTile = useStore((store) => store.setPinnedTile);
	const pinNewScreen = useStore((store) => store.pinNewScreen);
	const meetingDisconnection = useStore((store) => store.meetingDisconnection);
	const websocketNetworkStatus = useStore(({ connections }) => connections.status.websocket);

	const { closePipWindow } = usePiPWindow();
	const tiles = useTiles(meetingId);

	const { goToInfoPage, goToMeetingPage } = useRouting();

	const createSnackbar: CreateSnackbarFn = useSnackbar();

	const isDeclined = useRef(false);

	// Redirect to info page if meeting ended or some error occurred
	useEffect(() => {
		if (!isMeetingActive && !isDeclined.current) {
			meetingDisconnection(meetingId);
			goToInfoPage(PAGE_INFO_TYPE.MEETING_ENDED);
		}
		return (): void => {
			if (window.parent.document.fullscreenElement) {
				window.parent.document.exitFullscreen();
			}
		};
	}, [goToInfoPage, isMeetingActive, meetingDisconnection, meetingId]);

	// Leave meeting on window close
	const leaveMeetingAction = useCallback(() => leaveMeetingOnPageLeave(meetingId), [meetingId]);

	useEffect(() => {
		window.parent.addEventListener('beforeunload', leaveMeetingAction);
		return (): void => {
			window.parent.removeEventListener('beforeunload', leaveMeetingAction);
		};
	}, [leaveMeetingAction]);

	// Keep the pin on an existing tile
	useEffect(() => {
		const pinnedTile = useStore.getState().activeMeeting?.pinnedTile;
		// The mobile view has no stage
		const canHaveStage =
			size(getSharedScreens(meetingParticipants)) > 1 && !BrowserUtils.isMobile();
		if (!pinnedTile) {
			// With the stage there is always an automatic pin, so the last screen left becomes the main tile
			if (canHaveStage && meetingViewSelected === MeetingViewType.CINEMA) {
				setPinnedTile(getAutomaticPin(meetingParticipants));
			}
			return;
		}
		const isDisappeared = !find(
			tiles,
			(tile) => tile.userId === pinnedTile.userId && tile.type === pinnedTile.type
		);
		if (size(tiles) < 3) {
			// Remove pin in face to face mode
			setPinnedTile(undefined);
		} else if (isDisappeared) {
			// The participant left or stopped sharing: replace the pin with a screen still shared. A video is
			// replaced only to return to the stage.
			const isReplaceable = pinnedTile.type === STREAM_TYPE.SCREEN || canHaveStage;
			setPinnedTile(isReplaceable ? getAutomaticPin(meetingParticipants) : undefined);
		}
	}, [meetingParticipants, meetingViewSelected, tiles, setPinnedTile]);

	// Pin screen share tile if I join a meeting with it (to do only once after join)
	useEffect(() => {
		if (joinScreenChecked.current || mediaConnectionState !== MediaConnectionState.CONNECTED) {
			return;
		}
		joinScreenChecked.current = true;
		const screenShareUserId = findKey(mediaParticipants, (state) => state.screen);
		if (screenShareUserId) {
			pinNewScreen(screenShareUserId);
		}
	}, [mediaConnectionState, mediaParticipants, pinNewScreen]);

	// Disconnect user if he joins the meeting with other session
	const meetingParticipantClashedHandler = useCallback(
		(event: CustomEvent<MeetingWaitingParticipantClashedEvent['data']> | undefined) => {
			meetingDisconnection(event?.detail.meetingId ?? '');
			closePipWindow();
			goToInfoPage(PAGE_INFO_TYPE.ALREADY_ACTIVE_MEETING_SESSION);
		},
		[closePipWindow, goToInfoPage, meetingDisconnection]
	);
	useEventListener(EventName.MEETING_PARTICIPANT_CLASHED, meetingParticipantClashedHandler);

	// Redirect to info page when a moderator removes the user from the meeting
	const meetingParticipantKickedHandler = useCallback(() => {
		const state = useStore.getState();
		const roomId = getRoomIdByMeetingId(state, meetingId);
		const roomType = getRoomTypeSelector(state, roomId ?? '');
		const isChatRoom = !!roomType && roomType !== RoomType.TEMPORARY;
		meetingDisconnection(meetingId);
		closePipWindow();
		goToInfoPage(isChatRoom ? PAGE_INFO_TYPE.KICKED : PAGE_INFO_TYPE.KICKED_FROM_VIRTUAL_ROOM);
	}, [closePipWindow, goToInfoPage, meetingDisconnection, meetingId]);
	useEventListener(EventName.MEETING_PARTICIPANT_KICKED, meetingParticipantKickedHandler);

	// Redirect to info page when callee declines the call
	const meetingDeclinedHandler = useCallback(() => {
		isDeclined.current = true;
		closePipWindow();
		goToInfoPage(PAGE_INFO_TYPE.MEETING_DECLINED, meetingId);
	}, [closePipWindow, goToInfoPage, meetingId]);
	useEventListener(EventName.MEETING_DECLINED, meetingDeclinedHandler);

	// Display snackbar when user is muted by moderator
	const handleMutedEvent = useCallback(() => {
		createSnackbar({
			key: new Date().toLocaleString(),
			severity: 'info',
			label: mutedByModerator,
			actionLabel: okLabel,
			disableAutoHide: true
		});
	}, [createSnackbar, mutedByModerator, okLabel]);
	useEventListener(EventName.MEMBER_MUTED, handleMutedEvent);

	// Show a snackbar when WebSocket reconnects and automatically leave the meeting if the user is no longer present
	const websocketNetworkStatusPrev = useRef(websocketNetworkStatus);
	useEffect(() => {
		if (websocketNetworkStatusPrev.current === false && websocketNetworkStatus === true) {
			getMeetingByMeetingId(meetingId).then((meeting) => {
				const userInMeeting = find(
					meeting?.participants,
					(member) => member.userId === useStore.getState().session.id
				);
				if (userInMeeting) {
					createSnackbar({
						key: new Date().toLocaleString(),
						severity: 'info',
						label: connectionReestablishedLabel,
						hideButton: true
					});
				} else {
					meetingDisconnection(meetingId);
					goToInfoPage(PAGE_INFO_TYPE.GENERAL_ERROR);
				}
			});
		}
		websocketNetworkStatusPrev.current = websocketNetworkStatus;
	}, [
		connectionReestablishedLabel,
		createSnackbar,
		goToInfoPage,
		goToMeetingPage,
		meetingDisconnection,
		meetingId,
		websocketNetworkStatus
	]);
};

export default useGeneralMeetingControls;
