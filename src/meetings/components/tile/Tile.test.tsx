/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import React from 'react';

import { act, fireEvent, screen } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';
import { ConnectionQuality, Track } from 'livekit-client';

import Tile from './Tile';
import * as useContainerDimensionsModule from '../../../hooks/useContainerDimensions';
import * as meetingsApi from '../../../network/apis/MeetingsApi';
import useStore from '../../../store/Store';
import { createMockRemoteTrack, setMockCallState } from '../../../tests/createLiveKitMock';
import {
	createMockMeeting,
	createMockMember,
	createMockParticipants,
	createMockRoom,
	createMockUser
} from '../../../tests/createMock';
import { setup } from '../../../tests/test-utils';
import { MeetingBe } from '../../../types/network/models/meetingBeTypes';
import { MemberBe, RoomBe } from '../../../types/network/models/roomBeTypes';
import { UserBe } from '../../../types/network/models/userBeTypes';
import { STREAM_TYPE } from '../../../types/store/ActiveMeetingTypes';
import { MediaConnectionState } from '../../../types/store/MeetingMediaTypes';
import { MeetingParticipant } from '../../../types/store/MeetingTypes';
import { RootStore } from '../../../types/store/StoreTypes';

const iconVideoOffOutline = 'icon: VideoOffOutline';
const iconMicOffOutline = 'icon: MicOffOutline';

const user1: UserBe = createMockUser({ id: 'user1Id', name: 'user 1' });
const user2: UserBe = createMockUser({ id: 'user2Id', name: 'user 2' });
const user3: UserBe = createMockUser({ id: 'user3Id', name: 'user 3' });

const member1: MemberBe = createMockMember({ userId: user1.id, owner: true });
const member2: MemberBe = createMockMember({ userId: user2.id });
const member3: MemberBe = createMockMember({ userId: user3.id, owner: true });

const room: RoomBe = createMockRoom({ members: [member1, member2, member3] });

const user1Participant: MeetingParticipant = createMockParticipants({ userId: user1.id });
const user3Participant: MeetingParticipant = createMockParticipants({ userId: user3.id });
const user2Participant: MeetingParticipant = createMockParticipants({ userId: user2.id });
const meeting: MeetingBe = createMockMeeting({
	roomId: room.id,
	participants: [user1Participant, user2Participant, user3Participant]
});

const streamRef = React.createRef<HTMLVideoElement | null>();

const storeSetupMyTileAudioOnVideoOff = (): { user: UserEvent; store: RootStore } => {
	const store: RootStore = useStore.getState();
	const { user } = setup(
		<Tile
			userId={user1.id}
			meetingId={meeting.id}
			modalProps={{
				streamRef,
				audioStreamEnabled: true,
				streamMuted: true,
				videoStreamEnabled: false
			}}
		/>
	);
	return { user, store };
};

const storeSetupTileAudioOffAndVideoOn = (): { user: UserEvent; store: RootStore } => {
	const store: RootStore = useStore.getState();
	const { user } = setup(
		<Tile
			userId={user2.id}
			meetingId={meeting.id}
			modalProps={{
				streamRef,
				audioStreamEnabled: false,
				streamMuted: true,
				videoStreamEnabled: true
			}}
		/>
	);
	return { user, store };
};

const setupActiveMeeting = (): void => {
	const store: RootStore = useStore.getState();
	store.meetingConnection(meeting.id, { enabled: true, deviceId: 'audioId' });
	store.setMediaTalkingUsers(meeting.id, [user3.id]);

	setup(
		<Tile
			userId={user3.id}
			meetingId={meeting.id}
			modalProps={{
				streamRef,
				audioStreamEnabled: true,
				streamMuted: true,
				videoStreamEnabled: false
			}}
		/>
	);
};

const storeSetupTileAudioOnAndVideoOff = (): { user: UserEvent; store: RootStore } => {
	const store: RootStore = useStore.getState();
	const { user } = setup(
		<Tile
			userId={user3.id}
			meetingId={meeting.id}
			modalProps={{
				streamRef,
				audioStreamEnabled: true,
				streamMuted: true,
				videoStreamEnabled: false
			}}
		/>
	);
	return { user, store };
};

beforeEach(() => {
	const store: RootStore = useStore.getState();
	store.setUserInfo([user1, user2, user3]);
	store.setLoginInfo({ id: user1.id, name: user1.name });
	store.addRooms([room]);
	store.addMeetings([meeting]);
});

describe('Tile test - enter meeting modal', () => {
	test('my tile - everything is rendered correctly', () => {
		storeSetupMyTileAudioOnVideoOff();
		const videoIcon = screen.getByTestId(iconVideoOffOutline);
		expect(videoIcon).toBeVisible();
		expect(screen.queryByTestId(iconMicOffOutline)).not.toBeInTheDocument();
		const name = screen.getByText(user1.name);
		expect(name).toBeInTheDocument();
		const avatar = screen.getByTestId('avatar_box');
		expect(avatar).toBeInTheDocument();
	});
	test('my tile - hover on tile', async () => {
		const { user } = storeSetupMyTileAudioOnVideoOff();
		const tile = screen.getByTestId('tile');
		await user.hover(tile);
		expect(screen.queryByTestId('hover_container')).not.toBeInTheDocument();
	});
	test('user tile - audio on and video off', async () => {
		storeSetupTileAudioOnAndVideoOff();
		const videoIcon = screen.getByTestId(iconVideoOffOutline);
		expect(videoIcon).toBeVisible();
	});
	test('user tile - audio off and video on', async () => {
		storeSetupTileAudioOffAndVideoOn();
		expect(screen.queryByTestId(iconVideoOffOutline)).not.toBeInTheDocument();
		const audioIcon = screen.getByTestId(iconMicOffOutline);
		expect(audioIcon).toBeInTheDocument();
	});
	test('user tile - user is Talking', () => {
		setupActiveMeeting();
		expect(screen.getByTestId('tile_outline')).toHaveStyle('outline: 0.125rem solid #8bc34a;');
	});
});

describe('Tile test - on meeting', () => {
	test('My tile - audio and video off ', async () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setup(<Tile userId={user1.id} meetingId={meeting.id} />);
		expect(screen.getByTestId(iconMicOffOutline)).toBeInTheDocument();
		expect(screen.getByTestId(iconVideoOffOutline)).toBeInTheDocument();
	});

	test('My tile - audio and video on ', async () => {
		const store: RootStore = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setMockCallState(meeting.id, user1.id, { audio: true, video: true });
		setup(<Tile userId={user1.id} meetingId={meeting.id} />);
		expect(screen.queryByTestId(iconMicOffOutline)).not.toBeInTheDocument();
		expect(screen.queryByTestId(iconVideoOffOutline)).not.toBeInTheDocument();
	});

	test('My tile - screen share on', async () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setup(<Tile userId={user1.id} meetingId={meeting.id} isScreenShare />);
		expect(screen.queryByTestId(iconMicOffOutline)).not.toBeInTheDocument();
		expect(screen.queryByTestId(iconVideoOffOutline)).not.toBeInTheDocument();
		expect(screen.getByTestId('icon: ScreenSharingOnOutline')).toBeInTheDocument();
	});

	test('User tile - audio and video off ', async () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setup(<Tile userId={user2.id} meetingId={meeting.id} />);
		expect(screen.getByTestId(iconMicOffOutline)).toBeInTheDocument();
		expect(screen.getByTestId(iconVideoOffOutline)).toBeInTheDocument();
	});

	test('User tile - audio and video on ', async () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setMockCallState(meeting.id, user2.id, { audio: true, video: true });
		setup(<Tile userId={user2.id} meetingId={meeting.id} />);
		// the logged user is a moderator, so he can see the mute button
		const micIcons = await screen.findAllByTestId(iconMicOffOutline);
		expect(micIcons).toHaveLength(1);
		expect(screen.queryByTestId(iconVideoOffOutline)).not.toBeInTheDocument();
	});

	test('User tile - screen share on', async () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setup(<Tile userId={user1.id} meetingId={meeting.id} isScreenShare />);
		expect(screen.queryByTestId(iconMicOffOutline)).not.toBeInTheDocument();
		expect(screen.queryByTestId(iconVideoOffOutline)).not.toBeInTheDocument();
		expect(screen.getByTestId('icon: ScreenSharingOnOutline')).toBeInTheDocument();
	});

	test('User screen share tile shows the connection indicator when the connection is unstable', () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		store.setMediaConnectionState(meeting.id, MediaConnectionState.CONNECTED);
		store.setMediaConnectionQuality(meeting.id, user2.id, ConnectionQuality.Poor);
		setup(<Tile userId={user2.id} meetingId={meeting.id} isScreenShare />);
		expect(screen.getByTestId('connection_quality_indicator')).toBeInTheDocument();
	});

	test('Hand raised', async () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setup(<Tile userId={user1.id} meetingId={meeting.id} />);

		act(() => {
			setMockCallState(meeting.id, user1.id, { handRaisedAt: new Date().toISOString() });
		});

		expect(screen.getByTestId('tile_outline')).toHaveStyle('outline: 0.125rem solid #ffc107;');

		const hand = await screen.findByTestId('icon: Hand');
		expect(hand).toBeInTheDocument();
	});
});

describe('Tile size', () => {
	test('a tile is a 16:9 box with rounded corners by default', () => {
		setup(<Tile userId={user2.id} meetingId={meeting.id} />);
		expect(screen.getByTestId('tile')).toHaveStyle({
			'aspect-ratio': '16/9',
			'border-radius': '0.5rem'
		});
	});

	test('a tile with fill takes its whole container, without fixed ratio nor rounded corners', () => {
		setup(<Tile userId={user2.id} meetingId={meeting.id} fill />);
		const tile = screen.getByTestId('tile');
		expect(tile).toHaveStyle({ height: '100%', 'border-radius': '0' });
		expect(tile).not.toHaveStyle({ 'aspect-ratio': '16/9' });
	});
});

describe('Tile fitting', () => {
	const entirelyShown = 'object-fit: contain';
	const setupFillTile = (
		size: { width: number; height: number },
		props: Partial<React.ComponentProps<typeof Tile>> = {}
	): HTMLVideoElement => {
		vi.spyOn(useContainerDimensionsModule, 'default').mockReturnValue(size);
		const { container } = setup(<Tile userId={user2.id} meetingId={meeting.id} fill {...props} />);
		return container.querySelector('video')!;
	};

	test('a camera covers a cell close to 16:9', () => {
		expect(setupFillTile({ width: 1600, height: 1000 })).toHaveStyle('object-fit: cover');
	});

	test('a camera is entirely shown in a cell far from 16:9', () => {
		expect(setupFillTile({ width: 1422, height: 1080 })).toHaveStyle(entirelyShown);
	});

	test('a shared screen is never cropped', () => {
		expect(setupFillTile({ width: 1920, height: 1080 }, { isScreenShare: true })).toHaveStyle(
			entirelyShown
		);
	});

	test('a portrait camera is never cropped', () => {
		const video = setupFillTile({ width: 1920, height: 1080 });
		Object.defineProperty(video, 'videoWidth', { value: 720 });
		Object.defineProperty(video, 'videoHeight', { value: 1280 });
		fireEvent.loadedData(video);
		expect(video).toHaveStyle(entirelyShown);
	});
});

describe('Tile zoom', () => {
	const getTransform = (video: HTMLVideoElement): string => video.style.transform;

	const setupZoomTile = (
		props: Partial<React.ComponentProps<typeof Tile>> = {}
	): ReturnType<typeof setup> & { tile: HTMLElement; video: HTMLVideoElement } => {
		const utils = setup(
			<Tile userId={user2.id} meetingId={meeting.id} isScreenShare fill {...props} />
		);
		const video = utils.container.querySelector('video')!;
		return { ...utils, tile: screen.getByTestId('tile'), video };
	};

	test('the buttons change the zoom and its percentage', async () => {
		const { user, video } = setupZoomTile();
		await user.click(screen.getByRole('button', { name: 'Zoom in' }));
		expect(getTransform(video)).toContain('scale(1.25)');
		expect(screen.getByText('125%')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Zoom out' }));
		expect(getTransform(video)).toBe('');
		await user.click(screen.getByRole('button', { name: 'Zoom in' }));
		await user.click(screen.getByRole('button', { name: 'Reset zoom' }));
		expect(screen.getByText('100%')).toBeInTheDocument();
	});

	test('the keyboard changes the zoom, but not together with Ctrl', () => {
		const { tile, video } = setupZoomTile();
		expect(tile).toHaveAttribute('tabindex', '0');
		fireEvent.keyDown(tile, { key: '+', ctrlKey: true });
		expect(getTransform(video)).toBe('');
		fireEvent.keyDown(tile, { key: '+' });
		expect(getTransform(video)).toContain('scale(1.25)');
		fireEvent.keyDown(tile, { key: '0' });
		expect(getTransform(video)).toBe('');
	});

	test('a double click toggles between 1x and 2x', () => {
		const { tile, video } = setupZoomTile();
		fireEvent.doubleClick(tile);
		expect(getTransform(video)).toContain('scale(2)');
		fireEvent.doubleClick(tile);
		expect(getTransform(video)).toBe('');
	});

	test.each([
		['a shared screen', true, 'scale(4)'],
		['a camera', false, 'scale(2)']
	])('%s has its own maximum zoom', (_, isScreenShare, expected) => {
		setMockCallState(meeting.id, user2.id, { video: true });
		const { tile, video } = setupZoomTile({ isScreenShare });
		fireEvent.wheel(tile, { deltaY: -5000 });
		expect(getTransform(video)).toContain(expected);
	});

	test('the trackpad pinch of Safari zooms the tile and not the page', () => {
		const { tile, video } = setupZoomTile();
		const gesture = (type: string, scale: number): Event => {
			const event = Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true }), {
				scale
			});
			fireEvent(tile, event);
			return event;
		};
		expect(gesture('gesturestart', 1).defaultPrevented).toBe(true);
		expect(gesture('gesturechange', 1.5).defaultPrevented).toBe(true);
		gesture('gesturechange', 2);
		expect(getTransform(video)).toContain('scale(2)');
		gesture('gesturestart', 1);
		gesture('gesturechange', 1.5);
		expect(getTransform(video)).toContain('scale(3)');
	});

	test('the zoom is reset when the tile shows another user', () => {
		const { rerender, tile, video } = setupZoomTile();
		fireEvent.doubleClick(tile);
		rerender(<Tile userId={user3.id} meetingId={meeting.id} isScreenShare fill />);
		expect(getTransform(video)).toBe('');
	});

	test('the zoom is reset when the tile gets another track, not when the track is the same', () => {
		useStore.getState().meetingConnection(meeting.id);
		const setScreenTrack = (sid: string): void => {
			const track = createMockRemoteTrack(Track.Source.ScreenShare, { sid });
			act(() =>
				useStore.getState().setMediaTrack(meeting.id, user2.id, STREAM_TYPE.SCREEN, track, false)
			);
		};
		setScreenTrack('first');
		const { tile, video } = setupZoomTile();
		fireEvent.doubleClick(tile);
		act(() =>
			useStore.getState().setMediaTrackMuted(meeting.id, user2.id, STREAM_TYPE.SCREEN, true)
		);
		expect(getTransform(video)).toContain('scale(2)');
		setScreenTrack('second');
		expect(getTransform(video)).toBe('');
	});

	test('the zoom is reset when the tile is unpinned, not when it is pinned', () => {
		useStore.getState().meetingConnection(meeting.id);
		const { tile, video } = setupZoomTile();
		fireEvent.doubleClick(tile);
		act(() => useStore.getState().setPinnedTile({ userId: user2.id, type: STREAM_TYPE.SCREEN }));
		expect(getTransform(video)).toContain('scale(2)');
		act(() => useStore.getState().setPinnedTile(undefined));
		expect(getTransform(video)).toBe('');
	});

	test('a tile which does not fill its container has no zoom', () => {
		const { tile, video } = setupZoomTile({ fill: false });
		fireEvent.wheel(tile, { deltaY: -500 });
		fireEvent.doubleClick(tile);
		expect(getTransform(video)).toBe('');
		expect(tile).not.toHaveAttribute('tabindex');
		expect(screen.queryByTestId('zoom_controls')).not.toBeInTheDocument();
	});
});

describe('Tile actions', () => {
	test('mute for all appears and works if I am a moderator', async () => {
		const spyOnMute = vi.spyOn(meetingsApi, 'muteParticipant');
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setMockCallState(meeting.id, user2.id, { audio: true, video: true });

		const { user } = setup(<Tile userId={user2.id} meetingId={meeting.id} />);

		await user.hover(screen.getByTestId('tile'));

		const muteForAll = await screen.findByTestId(iconMicOffOutline);
		expect(muteForAll).toBeDefined();
		await user.click(muteForAll);

		const muteModal = await screen.findByTestId('mute_for_all_modal');
		expect(muteModal).toBeInTheDocument();

		const confirmButton = await screen.findByRole('button', { name: 'Mute for all' });

		await user.click(confirmButton);

		expect(spyOnMute).toHaveBeenCalledWith(meeting.id, user2.id);
		// the only icon is the one that appears when a user is muted
		expect(await screen.findAllByTestId(iconMicOffOutline)).toHaveLength(1);
	});

	test('mute for all does not appear if it is my tile', async () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setMockCallState(meeting.id, user1.id, { audio: true, video: true });
		const { user } = setup(<Tile userId={user1.id} meetingId={meeting.id} />);

		await user.hover(screen.getByTestId('tile'));

		expect(screen.queryByTestId(iconMicOffOutline)).not.toBeInTheDocument();
	});

	test('mute for all does not appear if I am not a moderator', async () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setMockCallState(meeting.id, user1.id, { audio: true, video: true });
		const { user } = setup(<Tile userId={user1.id} meetingId={meeting.id} />);

		await user.hover(screen.getByTestId('tile'));

		expect(screen.queryByTestId(iconMicOffOutline)).not.toBeInTheDocument();
	});
});

describe('Tile — LiveKit video track', () => {
	const videoOf = (): HTMLVideoElement => screen.getByTestId('tile_video') as HTMLVideoElement;

	const setupRemoteVideo = (muted = false): ReturnType<typeof createMockRemoteTrack> => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		setMockCallState(meeting.id, user2.id, { video: true });
		const track = createMockRemoteTrack(Track.Source.Camera);
		store.setMediaTrack(meeting.id, user2.id, STREAM_TYPE.VIDEO, track, muted);
		return track;
	};

	test('the subscribed camera track is attached to the tile video and detached on unmount', () => {
		const track = setupRemoteVideo();
		const { unmount } = setup(<Tile userId={user2.id} meetingId={meeting.id} />);
		const video = videoOf();
		expect(track.attach).toHaveBeenCalledWith(video);
		expect(video).toHaveAttribute('data-track-attached', 'true');
		unmount();
		expect(track.detach).toHaveBeenCalledWith(video);
	});

	test('a muted camera track is not attached', () => {
		const track = setupRemoteVideo(true);
		setup(<Tile userId={user2.id} meetingId={meeting.id} />);
		expect(track.attach).not.toHaveBeenCalled();
		expect(videoOf()).toHaveAttribute('data-track-attached', 'false');
	});

	test('the track is detached when it gets muted and attached again when unmuted', () => {
		const track = setupRemoteVideo();
		setup(<Tile userId={user2.id} meetingId={meeting.id} />);
		const video = videoOf();
		act(() => {
			useStore.getState().setMediaTrackMuted(meeting.id, user2.id, STREAM_TYPE.VIDEO, true);
		});
		expect(track.detach).toHaveBeenCalledWith(video);
		act(() => {
			useStore.getState().setMediaTrackMuted(meeting.id, user2.id, STREAM_TYPE.VIDEO, false);
		});
		expect(track.attach).toHaveBeenCalledTimes(2);
	});

	test('the track is not attached while the participant video flag is off', () => {
		const track = setupRemoteVideo();
		setMockCallState(meeting.id, user2.id, { video: false });
		setup(<Tile userId={user2.id} meetingId={meeting.id} />);
		expect(track.attach).not.toHaveBeenCalled();
	});

	test('the screen share tile attaches the screen track', () => {
		const store = useStore.getState();
		store.meetingConnection(meeting.id, { enabled: true });
		const track = createMockRemoteTrack(Track.Source.ScreenShare);
		store.setMediaTrack(meeting.id, user2.id, STREAM_TYPE.SCREEN, track, false);
		setup(<Tile userId={user2.id} meetingId={meeting.id} isScreenShare />);
		expect(track.attach).toHaveBeenCalledWith(videoOf());
		expect(screen.getByTestId('tile')).toHaveAttribute('data-type', STREAM_TYPE.SCREEN);
	});

	test('a picture-in-picture tile attaches the same track to its own element', () => {
		const track = setupRemoteVideo();
		setup(
			<>
				<Tile userId={user2.id} meetingId={meeting.id} />
				<Tile userId={user2.id} meetingId={meeting.id} isPip />
			</>
		);
		const [mainVideo, pipVideo] = screen.getAllByTestId('tile_video');
		expect(track.attach).toHaveBeenCalledWith(mainVideo);
		expect(track.attach).toHaveBeenCalledWith(pipVideo);
	});

	test('the tile exposes the talking state', () => {
		setupRemoteVideo();
		setup(<Tile userId={user2.id} meetingId={meeting.id} />);
		const tile = screen.getByTestId('tile');
		expect(tile).toHaveAttribute('data-user-id', user2.id);
		expect(tile).toHaveAttribute('data-talking', 'false');
		act(() => {
			useStore.getState().setMediaTalkingUsers(meeting.id, [user2.id]);
		});
		expect(tile).toHaveAttribute('data-talking', 'true');
	});
});
