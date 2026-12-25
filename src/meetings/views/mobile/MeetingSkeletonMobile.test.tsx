/*
 * SPDX-FileCopyrightText: 2024 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React from 'react';

import { act, screen } from '@testing-library/react';

import MeetingSkeletonMobile from './MeetingSkeletonMobile';
import useStore from '../../../store/Store';
import {
	createMockMeeting,
	createMockParticipants,
	createMockRoom,
	createMockUser
} from '../../../tests/createMock';
import { routerContextSetup } from '../../../tests/test-utils';
import { STREAM_TYPE } from '../../../types/store/ActiveMeetingTypes';
import { PiPProvider } from '../../components/pictureInPicture/PictureInPictureProvider';

const room = createMockRoom({ meetingId: 'meetingId' });
const meeting = createMockMeeting({ roomId: room.id });

describe('MeetingSkeletonMobile test', () => {
	test('Default view is tiles view', () => {
		routerContextSetup(
			<PiPProvider>
				<MeetingSkeletonMobile />
			</PiPProvider>,
			{ meetingId: room.meetingId }
		);
		const view = screen.getByTestId('mobile_skeleton_view');
		expect(view).toBeInTheDocument();
	});

	test('Conversation view', async () => {
		const store = useStore.getState();
		store.addRooms([room]);
		store.addMeetings([meeting]);
		const { user } = routerContextSetup(
			<PiPProvider>
				<MeetingSkeletonMobile />
			</PiPProvider>,
			{ meetingId: room.meetingId }
		);
		const conversationButton = screen.getByTestId('icon: MessageCircle');
		expect(conversationButton).toBeInTheDocument();

		await user.click(conversationButton);
		const view = screen.getByTestId('mobile_conversation_view');
		expect(view).toBeInTheDocument();
	});

	test('Participants view', async () => {
		const store = useStore.getState();
		store.addRooms([room]);
		store.addMeetings([meeting]);
		const { user } = routerContextSetup(
			<PiPProvider>
				<MeetingSkeletonMobile />
			</PiPProvider>,
			{ meetingId: room.meetingId }
		);
		const participantsButton = screen.getByTestId('icon: People');
		expect(participantsButton).toBeInTheDocument();

		await user.click(participantsButton);
		const view = screen.getByTestId('mobile_participants_view');
		expect(view).toBeInTheDocument();
	});
	test('The tiles view shows one tile while two screens are shared', () => {
		const participants = ['user1', 'user2', 'user3'].map((userId) =>
			createMockParticipants({ userId })
		);
		const store = useStore.getState();
		store.setUserInfo(
			participants.map(({ userId }) => createMockUser({ id: userId, name: userId }))
		);
		store.addRooms([room]);
		store.addMeetings([{ ...meeting, participants }]);
		store.meetingConnection(meeting.id);
		routerContextSetup(
			<PiPProvider>
				<MeetingSkeletonMobile />
			</PiPProvider>,
			{ meetingId: meeting.id }
		);
		act(() => store.changeStreamStatus(meeting.id, 'user2', STREAM_TYPE.SCREEN, true));
		act(() => store.changeStreamStatus(meeting.id, 'user3', STREAM_TYPE.SCREEN, true));
		expect(screen.getAllByTestId('tile')).toHaveLength(1);
		expect(screen.getByTestId('tile')).toHaveTextContent('user3');
	});
});
