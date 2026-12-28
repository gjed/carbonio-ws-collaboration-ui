/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useCallback, useMemo } from 'react';

import { getHasScreensStage, getPinnedTile } from '../store/selectors/ActiveMeetingSelectors';
import { getMediaParticipants } from '../store/selectors/MeetingMediaSelectors';
import {
	getMeetingParticipants,
	getNumberOfScreens,
	getNumberOfTiles
} from '../store/selectors/MeetingSelectors';
import useStore from '../store/Store';
import { PinnedTile, STREAM_TYPE } from '../types/store/ActiveMeetingTypes';
import { BrowserUtils } from '../utils/BrowserUtils';
import { getAutomaticPin } from '../utils/MeetingsUtils';

type usePinnedTileReturn = {
	isPinned: boolean;
	switchPinnedTile: () => void;
	canUsePinFeature: boolean;
};
const usePinnedTile = (
	meetingId: string,
	userId: string,
	isScreenShare = false
): usePinnedTileReturn => {
	const pinnedTile: PinnedTile | undefined = useStore(getPinnedTile);
	const setPinnedTile = useStore((store) => store.setPinnedTile);
	const numberOfTiles = useStore((store) => getNumberOfTiles(store, meetingId));
	// The mobile view has no stage
	const hasStage = useStore(
		(store) => getHasScreensStage(store, meetingId) && !BrowserUtils.isMobile()
	);

	const isPinned = useMemo(
		() =>
			!!pinnedTile &&
			!hasStage &&
			pinnedTile.userId === userId &&
			((pinnedTile.type === STREAM_TYPE.VIDEO && !isScreenShare) ||
				(pinnedTile.type === STREAM_TYPE.SCREEN && isScreenShare)),
		[pinnedTile, hasStage, userId, isScreenShare]
	);

	const switchPinnedTile = useCallback(() => {
		if (!isPinned) {
			setPinnedTile({ userId, type: isScreenShare ? STREAM_TYPE.SCREEN : STREAM_TYPE.VIDEO });
			return;
		}
		// A camera leaves its place to the shared screens, a screen only to the stage. The automatic pin
		// also remembers the view to restore after the last share.
		const store = useStore.getState();
		const minimumScreens = isScreenShare ? 2 : 1;
		const returnsToScreens =
			getNumberOfScreens(store, meetingId) >= minimumScreens && !BrowserUtils.isMobile();
		setPinnedTile(
			returnsToScreens
				? getAutomaticPin(
						getMeetingParticipants(store, meetingId),
						getMediaParticipants(store, meetingId)
					)
				: undefined
		);
	}, [isPinned, isScreenShare, meetingId, setPinnedTile, userId]);

	const canUsePinFeature = useMemo(() => numberOfTiles > 2, [numberOfTiles]);

	return { isPinned, switchPinnedTile, canUsePinFeature };
};

export default usePinnedTile;
