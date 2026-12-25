/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import React from 'react';

import { act, screen, waitFor, within } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';
import { last, map } from 'lodash';

import * as useContainerDimensionsModule from '../../../hooks/useContainerDimensions';
import * as usePipWindowModule from '../../../hooks/usePipWindow';
import useStore from '../../../store/Store';
import {
	createMockMeeting,
	createMockParticipants,
	createMockRoom,
	createMockUser
} from '../../../tests/createMock';
import { routerContextSetup } from '../../../tests/test-utils';
import {
	MeetingViewType,
	STREAM_TYPE,
	Subscription
} from '../../../types/store/ActiveMeetingTypes';
import { RootStore } from '../../../types/store/StoreTypes';
import MeetingSkeleton from '../../views/MeetingSkeleton';

vi.mock('../../../hooks/useRouting');
vi.mock('../virtualBackground/SelfieSegmentationManager');
vi.mock('../../../utils/MeetingsUtils');

const room = createMockRoom({ id: 'roomId' });
const updateSubscription = vi.fn();

const userId = (index: number): string => `user${index}`;

const buildMeeting = (
	numberOfUsers: number,
	sharing: number[] = []
): ReturnType<typeof createMockMeeting> =>
	createMockMeeting({
		id: 'meetingId',
		roomId: room.id,
		participants: Array.from({ length: numberOfUsers }, (_, index) =>
			createMockParticipants({
				userId: userId(index),
				joinedAt: `2024-01-01T10:0${index}:00.000Z`,
				screenStreamEnabled: sharing.includes(index)
			})
		)
	});

const setupMeeting = async (
	numberOfUsers = 4,
	sharing: number[] = []
): Promise<{ user: UserEvent }> => {
	const meeting = buildMeeting(numberOfUsers, sharing);
	const store = useStore.getState();
	store.setUserInfo(
		map(meeting.participants, ({ userId: id }) => createMockUser({ id, name: `Name of ${id}` }))
	);
	store.setLoginInfo({ id: userId(0), name: `Name of ${userId(0)}` });
	store.addRooms([room]);
	store.addMeetings([meeting]);
	store.meetingConnection(meeting.id);
	useStore.setState({ setUpdateSubscription: updateSubscription });
	// The buttons of the action bar read the permissions of the devices after the first render
	return act(async () => routerContextSetup(<MeetingSkeleton />, { meetingId: meeting.id }));
};

// A change of the view mounts the action bar again, which reads the devices asynchronously
const update = (action: (store: RootStore) => void): Promise<void> =>
	act(async () => action(useStore.getState()));

const share = (index: number, status = true): Promise<void> =>
	update((store) => {
		vi.advanceTimersByTime(1000);
		store.changeStreamStatus('meetingId', userId(index), STREAM_TYPE.SCREEN, status);
	});

const getNames = (container: HTMLElement): string[] =>
	map(
		within(container).queryAllByTestId('tile'),
		(tile) => /user\d/.exec(tile.textContent ?? '')?.[0] ?? ''
	);

const getStage = (): string[] => getNames(screen.getByTestId('screensStage'));
const getMain = (): string[] => getNames(screen.getByTestId('cinemaModeView'));
const getStrip = (): string[] => getNames(screen.getByTestId('participantStrip'));
const getView = (): MeetingViewType | undefined =>
	useStore.getState().activeMeeting?.meetingViewSelected;

const clickPin = async (user: UserEvent, container: string, index: number): Promise<void> => {
	const pinButtons = within(screen.getByTestId(container)).getAllByRole('button', {
		name: '',
		hidden: true
	});
	const pins = pinButtons.filter((button) => button.querySelector('[data-testid*="in3Outline"]'));
	await user.click(pins[index]);
};

const getLastSubscriptions = (type: STREAM_TYPE): string[] => {
	const subscriptions: Subscription[] = last(updateSubscription.mock.calls)?.[1] ?? [];
	return map(
		subscriptions.filter((subscription) => subscription.type === type),
		'userId'
	).sort();
};

beforeEach(() => {
	updateSubscription.mockClear();
	vi.spyOn(useContainerDimensionsModule, 'default').mockReturnValue({ width: 300, height: 1200 });
});

describe('Stage of the shared screens', () => {
	test('With one share the main tile is that screen and there is no stage', async () => {
		await setupMeeting();
		await share(1);
		expect(screen.queryByTestId('screensStage')).not.toBeInTheDocument();
		expect(getMain()).toEqual(['user1']);
	});

	test('Two shares are both on the stage and the strip has only cameras', async () => {
		await setupMeeting();
		await share(1);
		await share(2);
		expect(getStage()).toEqual(['user1', 'user2']);
		expect(getStrip().sort()).toEqual(['user0', 'user1', 'user2', 'user3']);
		expect(within(screen.getByTestId('screensStage')).queryByTestId('icon: Unpin3Outline')).toBe(
			null
		);
	});

	test('The stage leaves room for the strip only while it is open', async () => {
		await setupMeeting();
		await share(1);
		// jsdom doesn't parse clamp(), so the rule is only in the text of the style tags
		const hasStripSpace = (): boolean =>
			Array.from(document.querySelectorAll('style')).some(
				({ textContent }) =>
					textContent?.includes('padding-right:clamp(10.375rem, 35%, 18.75rem)') &&
					Array.from(screen.getByTestId('cinemaModeView').classList).some((className) =>
						textContent.includes(`.${className}{`)
					)
			);
		expect(hasStripSpace()).toBe(false);
		await share(2);
		expect(hasStripSpace()).toBe(true);
		await update((store) => store.setIsCarouseVisible(false));
		expect(hasStripSpace()).toBe(false);
	});

	test('One click pins a tile of the stage and a new share does not replace it', async () => {
		const { user } = await setupMeeting();
		await share(1);
		await share(2);
		// The last share has the automatic pin
		await clickPin(user, 'screensStage', 1);
		expect(screen.queryByTestId('screensStage')).not.toBeInTheDocument();
		expect(getMain()).toEqual(['user2']);
		await share(3);
		expect(screen.queryByTestId('screensStage')).not.toBeInTheDocument();
		expect(getMain()).toEqual(['user2']);
	});

	test('A camera pinned from the strip becomes the only main tile', async () => {
		const { user } = await setupMeeting();
		await share(1);
		await share(2);
		const pinned = getStrip()[0];
		await clickPin(user, 'participantStrip', 0);
		expect(getMain()).toEqual([pinned]);
		expect(getStrip()).toHaveLength(5);
	});

	test('When the pinned share stops the stage returns, then the last share is the main tile', async () => {
		await setupMeeting();
		await share(1);
		await share(2);
		await share(3);
		await update((store) => store.setPinnedTile({ userId: userId(2), type: STREAM_TYPE.SCREEN }));
		expect(getMain()).toEqual(['user2']);
		await share(2, false);
		expect(getStage()).toEqual(['user1', 'user3']);
		await share(3, false);
		expect(getMain()).toEqual(['user1']);
		expect(useStore.getState().activeMeeting?.pinnedTile?.type).toBe(STREAM_TYPE.SCREEN);
	});

	test('When a pinned camera leaves the stage returns', async () => {
		await setupMeeting();
		await share(1);
		await share(2);
		await update((store) => store.setPinnedTile({ userId: userId(3), type: STREAM_TYPE.VIDEO }));
		expect(getMain()).toEqual(['user3']);
		await update((store) => store.removeParticipant('meetingId', userId(3)));
		expect(getStage()).toEqual(['user1', 'user2']);
	});

	test.each([MeetingViewType.GRID, MeetingViewType.CINEMA])(
		'Unpinning returns to the stage when the view before the pin was %s',
		async (view) => {
			const { user } = await setupMeeting();
			await update((store) => store.setMeetingViewSelected(view));
			await share(1);
			await share(2);
			await update((store) => store.setMeetingViewSelected(view));
			await update((store) => store.setPinnedTile({ userId: userId(1), type: STREAM_TYPE.SCREEN }));
			expect(getMain()).toEqual(['user1']);
			await clickPin(user, 'cinemaModeView', 0);
			expect(getStage()).toEqual(['user1', 'user2']);
			await share(1, false);
			await share(2, false);
			expect(getView()).toBe(view);
		}
	);

	test.each([MeetingViewType.GRID, MeetingViewType.CINEMA])(
		'Unpinning a camera shows the only shared screen when the view before the pin was %s',
		async (view) => {
			const { user } = await setupMeeting();
			await update((store) => store.setMeetingViewSelected(view));
			await update((store) => store.setPinnedTile({ userId: userId(3), type: STREAM_TYPE.VIDEO }));
			await share(1);
			expect(getMain()).toEqual(['user3']);
			await clickPin(user, 'cinemaModeView', 0);
			expect(getMain()).toEqual(['user1']);
			expect(useStore.getState().activeMeeting?.pinnedTile).toMatchObject({
				userId: 'user1',
				type: STREAM_TYPE.SCREEN,
				isAutomatic: true
			});
			await share(1, false);
			expect(getView()).toBe(view);
		}
	);

	test.each([MeetingViewType.GRID, MeetingViewType.CINEMA])(
		'Unpinning the only shared screen releases it when the view before the pin was %s',
		async (view) => {
			const { user } = await setupMeeting();
			await update((store) => store.setMeetingViewSelected(view));
			await share(1);
			expect(getMain()).toEqual(['user1']);
			await clickPin(user, 'cinemaModeView', 0);
			expect(useStore.getState().activeMeeting?.pinnedTile).toBeUndefined();
			expect(getView()).toBe(view);
		}
	);

	test('The first share switches the grid to cinema and the end of the last one returns to it', async () => {
		await setupMeeting();
		expect(getView()).toBe(MeetingViewType.GRID);
		await share(1);
		expect(getView()).toBe(MeetingViewType.CINEMA);
		await share(2);
		await share(1, false);
		expect(getMain()).toEqual(['user2']);
		await share(2, false);
		expect(screen.getByTestId('gridModeView')).toBeInTheDocument();
	});

	test('The grid can be chosen while two screens are shared', async () => {
		await setupMeeting();
		await share(1);
		await share(2);
		await update((store) => store.setMeetingViewSelected(MeetingViewType.GRID));
		expect(screen.getByTestId('gridModeView')).toBeInTheDocument();
		expect(useStore.getState().activeMeeting?.pinnedTile).toBeUndefined();
	});

	test('With cinema chosen from the grid the last share left is the main tile', async () => {
		await setupMeeting();
		await share(1);
		await share(2);
		await update((store) => store.setMeetingViewSelected(MeetingViewType.GRID));
		await update((store) => store.setMeetingViewSelected(MeetingViewType.CINEMA));
		expect(getStage()).toEqual(['user1', 'user2']);
		await share(2, false);
		expect(getMain()).toEqual(['user1']);
	});

	test('The order does not change when somebody speaks', async () => {
		await setupMeeting();
		await share(3);
		await share(1);
		expect(getStage()).toEqual(['user3', 'user1']);
		await update((store) => store.setTalkingUser(userId(1), true));
		act(() => {
			vi.advanceTimersByTime(3000);
		});
		expect(getStrip()[0]).toBe('user1');
		expect(getStage()).toEqual(['user3', 'user1']);
	});

	test('Joining while three shares run shows them, and two stay when the pinned one stops', async () => {
		await setupMeeting(4, [1, 2, 3]);
		expect(getStage()).toEqual(['user1', 'user2', 'user3']);
		const pinnedTile = useStore.getState().activeMeeting?.pinnedTile;
		expect(pinnedTile?.isAutomatic).toBe(true);
		await update((store) =>
			store.changeStreamStatus('meetingId', pinnedTile!.userId, STREAM_TYPE.SCREEN, false)
		);
		expect(getStage()).toEqual(
			['user1', 'user2', 'user3'].filter((id) => id !== pinnedTile?.userId)
		);
	});

	test('After a reconnect the last share left is still the main tile', async () => {
		await setupMeeting();
		await share(1);
		await share(2);
		// The meeting is loaded again without the dates of the shares
		await update((store) => store.addMeetings([buildMeeting(4, [1, 2])]));
		expect(getStage()).toEqual(['user1', 'user2']);
		await share(1, false);
		expect(getMain()).toEqual(['user2']);
	});
});

describe('Subscriptions of the stage', () => {
	test('They hold every screen of the stage with the strip open and closed', async () => {
		await setupMeeting();
		await share(1);
		await share(2);
		await waitFor(() =>
			expect(getLastSubscriptions(STREAM_TYPE.SCREEN)).toEqual(['user1', 'user2'])
		);
		expect(getLastSubscriptions(STREAM_TYPE.VIDEO)).toHaveLength(4);
		await update((store) => store.setIsCarouseVisible(false));
		expect(getLastSubscriptions(STREAM_TYPE.SCREEN)).toEqual(['user1', 'user2']);
		expect(getLastSubscriptions(STREAM_TYPE.VIDEO)).toEqual([]);
	});

	test('They hold the screens when the strip has no room for a tile', async () => {
		vi.spyOn(useContainerDimensionsModule, 'default').mockReturnValue({ width: 300, height: 100 });
		await setupMeeting();
		await share(1);
		await share(2);
		expect(getStrip()).toEqual([]);
		expect(getLastSubscriptions(STREAM_TYPE.SCREEN)).toEqual(['user1', 'user2']);
	});

	test.each([true, false])('They follow the page, strip open: %s', async (isStripOpen) => {
		vi.spyOn(useContainerDimensionsModule, 'default').mockReturnValue({ width: 600, height: 300 });
		const sharing = [0, 1, 2, 3, 4, 5, 6];
		const { user } = await setupMeeting(8, sharing);
		await update((store) => store.setIsCarouseVisible(isStripOpen));
		expect(getStage()).toEqual(map([0, 1, 2, 3, 4, 5], userId));
		expect(getLastSubscriptions(STREAM_TYPE.SCREEN)).toEqual(getStage());

		await user.click(
			within(screen.getByTestId('stagePagination')).getByTestId('icon: ChevronDownOutline')
		);
		expect(getStage()).toContain('user6');
		expect(getStage()).not.toContain('user0');
		expect(getLastSubscriptions(STREAM_TYPE.SCREEN)).toEqual(getStage());
	});

	test.each([true, false])(
		'They hold the pinned screen of another page only while picture-in-picture is open, strip open: %s',
		async (isStripOpen) => {
			vi.spyOn(useContainerDimensionsModule, 'default').mockReturnValue({
				width: 600,
				height: 300
			});
			const usePipWindow = vi.spyOn(usePipWindowModule, 'default');
			const pip = { isSupported: true, requestPipWindow: vi.fn(), closePipWindow: vi.fn() };
			usePipWindow.mockReturnValue({ ...pip, pipWindow: null });
			await setupMeeting(8, [0, 1, 2, 3, 4, 5]);
			await update((store) => store.setIsCarouseVisible(isStripOpen));
			await share(6);
			expect(getLastSubscriptions(STREAM_TYPE.SCREEN)).not.toContain('user6');

			usePipWindow.mockReturnValue({ ...pip, pipWindow: window });
			await update((store) => store.setTalkingUser(userId(7), true));
			expect(getStage()).not.toContain('user6');
			expect(getLastSubscriptions(STREAM_TYPE.SCREEN)).toEqual([...getStage(), 'user6']);
		}
	);
});
