/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useCallback, useEffect, useRef } from 'react';

import { CreateSnackbarFn, useSnackbar } from '@zextras/carbonio-design-system';
import { find, noop, size, some } from 'lodash';
import { useTranslation } from 'react-i18next';

import useEventListener, { EventName, MeetingMediaEndedEvent } from './useEventListener';
import usePiPWindow from './usePipWindow';
import useRouting from './useRouting';
import { PAGE_INFO_TYPE } from '../meetings/contexts/routerContext';
import { getMeetingByMeetingId, leaveMeetingOnPageLeave } from '../network';
import useTiles from './useTiles';
import { getMediaSession, getMeetingViewSelected } from '../store/selectors/ActiveMeetingSelectors';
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
import { MediaConnectionState, MediaEndReason } from '../types/store/MeetingMediaTypes';
import { MeetingParticipantMap } from '../types/store/MeetingTypes';
import { RoomType } from '../types/store/RoomTypes';
import { BrowserUtils } from '../utils/BrowserUtils';
import { responseStatus } from '../utils/FetchUtils';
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
	const mustPinScreen = useRef(true);
	const meetingViewSelected = useStore(getMeetingViewSelected);
	const setPinnedTile = useStore((store) => store.setPinnedTile);
	const pinNewScreen = useStore((store) => store.pinNewScreen);
	const meetingDisconnection = useStore((store) => store.meetingDisconnection);
	const websocketNetworkStatus = useStore(({ connections }) => connections.status.websocket);

	const { closePipWindow } = usePiPWindow();
	const tiles = useTiles(meetingId);

	const { goToInfoPage } = useRouting();

	const createSnackbar: CreateSnackbarFn = useSnackbar();

	const infoPageShown = useRef(false);

	const showInfoPage = useCallback(
		(infoType: PAGE_INFO_TYPE) => {
			if (infoPageShown.current) return;
			infoPageShown.current = true;
			meetingDisconnection(meetingId);
			closePipWindow();
			goToInfoPage(infoType);
		},
		[closePipWindow, goToInfoPage, meetingDisconnection, meetingId]
	);

	const kickedInfoPage = useCallback((): PAGE_INFO_TYPE => {
		const state = useStore.getState();
		const roomId = getRoomIdByMeetingId(state, meetingId);
		const roomType = getRoomTypeSelector(state, roomId ?? '');
		const isChatRoom = !!roomType && roomType !== RoomType.TEMPORARY;
		return isChatRoom ? PAGE_INFO_TYPE.KICKED : PAGE_INFO_TYPE.KICKED_FROM_VIRTUAL_ROOM;
	}, [meetingId]);

	// Redirect to info page if meeting ended or some error occurred
	useEffect(() => {
		if (!isMeetingActive) {
			showInfoPage(PAGE_INFO_TYPE.MEETING_ENDED);
		}
		return (): void => {
			if (window.parent.document.fullscreenElement) {
				window.parent.document.exitFullscreen();
			}
		};
	}, [isMeetingActive, showInfoPage]);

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
			size(getSharedScreens(meetingParticipants, mediaParticipants)) > 1 &&
			!BrowserUtils.isMobile();
		if (!pinnedTile) {
			// With the stage there is always an automatic pin, so the last screen left becomes the main tile
			if (canHaveStage && meetingViewSelected === MeetingViewType.CINEMA) {
				setPinnedTile(getAutomaticPin(meetingParticipants, mediaParticipants));
			}
			return;
		}
		const isDisappeared = !find(
			tiles,
			(tile) => tile.userId === pinnedTile.userId && tile.type === pinnedTile.type
		);
		// A lost connection removes all the remote screens: pin one again when they are back
		if (
			isDisappeared &&
			pinnedTile.type === STREAM_TYPE.SCREEN &&
			mediaConnectionState === MediaConnectionState.RECONNECTING
		) {
			mustPinScreen.current = true;
		}
		// While the room reconnects the remote screens are missing, so a call of two only looks face to face
		const canLosePin =
			pinnedTile.type === STREAM_TYPE.SCREEN ||
			mediaConnectionState !== MediaConnectionState.RECONNECTING;
		if (size(tiles) < 3 && canLosePin) {
			// Remove pin in face to face mode
			setPinnedTile(undefined);
		} else if (isDisappeared) {
			// The participant left or stopped sharing: replace the pin with a screen still shared. A video is
			// replaced only to return to the stage.
			const isReplaceable = pinnedTile.type === STREAM_TYPE.SCREEN || canHaveStage;
			setPinnedTile(
				isReplaceable ? getAutomaticPin(meetingParticipants, mediaParticipants) : undefined
			);
		}
	}, [
		mediaConnectionState,
		mediaParticipants,
		meetingParticipants,
		meetingViewSelected,
		tiles,
		setPinnedTile
	]);

	// Pin the shared screen once after the join, and once after a reconnect which lost the pinned one
	useEffect(() => {
		if (!mustPinScreen.current || mediaConnectionState !== MediaConnectionState.CONNECTED) {
			return;
		}
		const screenToPin = getAutomaticPin(meetingParticipants, mediaParticipants);
		// The room can connect before the participants of the meeting are loaded
		if (!screenToPin && some(mediaParticipants, 'screen')) return;
		mustPinScreen.current = false;
		if (screenToPin) {
			pinNewScreen(screenToPin.userId);
		}
	}, [mediaConnectionState, mediaParticipants, meetingParticipants, pinNewScreen]);

	// Disconnect user if he joins the meeting with other session
	const meetingParticipantClashedHandler = useCallback(
		() => showInfoPage(PAGE_INFO_TYPE.ALREADY_ACTIVE_MEETING_SESSION),
		[showInfoPage]
	);
	useEventListener(EventName.MEETING_PARTICIPANT_CLASHED, meetingParticipantClashedHandler);

	// Redirect to info page when a moderator removes the user from the meeting
	const meetingParticipantKickedHandler = useCallback(
		() => showInfoPage(kickedInfoPage()),
		[kickedInfoPage, showInfoPage]
	);
	useEventListener(EventName.MEETING_PARTICIPANT_KICKED, meetingParticipantKickedHandler);

	const meetingMediaEndedHandler = useCallback(
		(event: CustomEvent<MeetingMediaEndedEvent['data']> | undefined) => {
			if (event?.detail.meetingId !== meetingId) return;
			switch (event.detail.reason) {
				case MediaEndReason.KICKED:
					showInfoPage(kickedInfoPage());
					break;
				case MediaEndReason.STOPPED:
					showInfoPage(PAGE_INFO_TYPE.MEETING_ENDED);
					break;
				case MediaEndReason.CLASHED:
					showInfoPage(PAGE_INFO_TYPE.ALREADY_ACTIVE_MEETING_SESSION);
					break;
				case MediaEndReason.REMOVED:
					showInfoPage(PAGE_INFO_TYPE.GENERAL_ERROR);
					break;
				default:
					break;
			}
		},
		[kickedInfoPage, meetingId, showInfoPage]
	);
	useEventListener(EventName.MEETING_MEDIA_ENDED, meetingMediaEndedHandler);

	const isLeavingMeeting = useCallback((): boolean => {
		const { activeMeeting } = useStore.getState();
		return activeMeeting?.meetingId !== meetingId || !!getMediaSession(useStore.getState())?.closed;
	}, [meetingId]);

	// A clash also reports the user as left, so leave only when WSC no longer lists the user
	const meetingOwnLeftHandler = useCallback(() => {
		if (isLeavingMeeting()) return;
		const showRemovedPage = (): void => {
			if (!isLeavingMeeting()) showInfoPage(PAGE_INFO_TYPE.GENERAL_ERROR);
		};
		getMeetingByMeetingId(meetingId)
			.then((meeting) => {
				const myId = useStore.getState().session.id;
				const listed = some(meeting.participants, ({ userId }) => userId === myId);
				if (meeting.active && !listed) showRemovedPage();
			})
			.catch((reason) => {
				const status = responseStatus(reason);
				if (status === 403 || status === 404) showRemovedPage();
			});
	}, [isLeavingMeeting, meetingId, showInfoPage]);
	useEventListener(EventName.MEETING_OWN_LEFT, meetingOwnLeftHandler);

	// Redirect to info page when callee declines the call
	const meetingDeclinedHandler = useCallback(() => {
		infoPageShown.current = true;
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

	// Show a snackbar when WebSocket reconnects
	const websocketNetworkStatusPrev = useRef(websocketNetworkStatus);
	useEffect(() => {
		if (websocketNetworkStatusPrev.current === false && websocketNetworkStatus === true) {
			getMeetingByMeetingId(meetingId).catch(noop);
			createSnackbar({
				key: new Date().toLocaleString(),
				severity: 'info',
				label: connectionReestablishedLabel,
				hideButton: true
			});
		}
		websocketNetworkStatusPrev.current = websocketNetworkStatus;
	}, [connectionReestablishedLabel, createSnackbar, meetingId, websocketNetworkStatus]);
};

export default useGeneralMeetingControls;
