/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import React from 'react';

import { fireEvent, screen, within } from '@testing-library/react';

import CinemaMode from './CinemaMode';
import * as useContainerDimensionsModule from '../../../hooks/useContainerDimensions';
import useStore from '../../../store/Store';
import { setMockCallState } from '../../../tests/createLiveKitMock';
import {
	createMockMeeting,
	createMockMember,
	createMockParticipants,
	createMockRoom,
	createMockUser
} from '../../../tests/createMock';
import { routerContextSetup } from '../../../tests/test-utils';
import { MeetingBe } from '../../../types/network/models/meetingBeTypes';
import { RoomBe, RoomType } from '../../../types/network/models/roomBeTypes';
import { MeetingParticipant } from '../../../types/store/MeetingTypes';
import { RootStore } from '../../../types/store/StoreTypes';

const user1 = createMockUser({ id: 'user1', name: 'User 1' });
const user2 = createMockUser({ id: 'user2', name: 'User 2' });
const user3 = createMockUser({ id: 'user3', name: 'User 3' });
const user4 = createMockUser({ id: 'user4', name: 'User 4' });

const groupRoom: RoomBe = createMockRoom({
	id: 'room-test',
	type: RoomType.GROUP,
	members: [
		createMockMember({ userId: user1.id, owner: true }),
		createMockMember({ userId: user2.id, owner: true })
	],
	userSettings: { muted: false }
});

const user1Participant: MeetingParticipant = createMockParticipants({ userId: user1.id });

const user2Participant: MeetingParticipant = createMockParticipants({ userId: user2.id });

const user3Participant: MeetingParticipant = createMockParticipants({ userId: user3.id });

const user4Participant: MeetingParticipant = createMockParticipants({ userId: user4.id });

const groupMeeting: MeetingBe = createMockMeeting({
	roomId: groupRoom.id,
	participants: [user1Participant, user2Participant, user3Participant, user4Participant]
});

describe('CinemaMode', () => {
	test('It should display the CinemaMode component', async () => {
		const store: RootStore = useStore.getState();
		store.addRooms([groupRoom]);
		store.addMeetings([groupMeeting]);
		store.meetingConnection(groupMeeting.id);
		localStorage.setItem(
			'settings',
			JSON.stringify({ 'settings.appearance_setting.scaling': 100 })
		);
		routerContextSetup(<CinemaMode />, { meetingId: groupMeeting.id });
		const cinemaModeView = await screen.findByTestId('cinemaModeView');
		expect(cinemaModeView).toBeInTheDocument();
	});

	test('Scrolling a strip which shows two people does not skip anyone', async () => {
		// Room for two tiles
		vi.spyOn(useContainerDimensionsModule, 'default').mockReturnValue({ width: 300, height: 400 });
		const userIds = ['user1', 'user2', 'user3', 'user4', 'user5', 'user6'];
		const store: RootStore = useStore.getState();
		store.setUserInfo(userIds.map((id) => createMockUser({ id, name: `Name of ${id}` })));
		store.addRooms([groupRoom]);
		store.addMeetings([
			{ ...groupMeeting, participants: userIds.map((userId) => createMockParticipants({ userId })) }
		]);
		store.meetingConnection(groupMeeting.id);
		const { user } = routerContextSetup(<CinemaMode />, { meetingId: groupMeeting.id });

		const strip = within(await screen.findByTestId('participantStrip'));
		const getNames = (): (string | null)[] =>
			strip.getAllByText(/^Name of/).map((name) => name.textContent);

		const firstPage = getNames();
		expect(firstPage).toHaveLength(2);
		await user.click(strip.getByTestId('icon: ChevronDownOutline'));
		const secondPage = getNames();
		await user.click(strip.getByTestId('icon: ChevronDownOutline'));
		expect(new Set([...firstPage, ...secondPage, ...getNames()]).size).toBe(5);
	});

	test('The wheel zooms the main tile and not the ones of the strip', async () => {
		vi.spyOn(useContainerDimensionsModule, 'default').mockReturnValue({ width: 300, height: 800 });
		const store: RootStore = useStore.getState();
		store.addRooms([groupRoom]);
		store.addMeetings([groupMeeting]);
		store.meetingConnection(groupMeeting.id);
		groupMeeting.participants.forEach(({ userId }) =>
			setMockCallState(groupMeeting.id, userId, { video: true })
		);
		routerContextSetup(<CinemaMode />, { meetingId: groupMeeting.id });

		const mainTile = within(await screen.findByTestId('cinemaModeView')).getByTestId('tile');
		const [stripTile] = within(screen.getByTestId('participantStrip')).getAllByTestId('tile');

		fireEvent.wheel(stripTile, { deltaY: -300 });
		expect(stripTile.querySelector('video')?.style.transform).toBe('');
		expect(mainTile.querySelector('video')?.style.transform).toBe('');

		fireEvent.wheel(mainTile, { deltaY: -300 });
		expect(mainTile.querySelector('video')?.style.transform).toMatch(/scale\(1\.8/);
	});
});
