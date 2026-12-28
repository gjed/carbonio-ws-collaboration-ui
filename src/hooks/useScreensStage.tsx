/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { RefObject, useMemo } from 'react';

import { size } from 'lodash';

import useContainerDimensions from './useContainerDimensions';
import usePagination from './usePagination';
import { getHasScreensStage } from '../store/selectors/ActiveMeetingSelectors';
import { getMediaParticipants } from '../store/selectors/MeetingMediaSelectors';
import { getMeetingParticipants } from '../store/selectors/MeetingSelectors';
import useStore from '../store/Store';
import { TileData } from '../types/store/ActiveMeetingTypes';
import { getSharedScreens, getStageGrid } from '../utils/MeetingsUtils';

export type ScreensStageData = {
	// The screens of the visible page
	screens: TileData[];
	rows: number;
	columns: number;
	pagination: ReturnType<typeof usePagination>;
};

// Undefined when the main area shows a single tile
const useScreensStage = (
	meetingId: string,
	containerRef: RefObject<HTMLDivElement>
): ScreensStageData | undefined => {
	const participants = useStore((store) => getMeetingParticipants(store, meetingId));
	const callStates = useStore((store) => getMediaParticipants(store, meetingId));
	const hasStage = useStore((store) => getHasScreensStage(store, meetingId));

	const dimensions = useContainerDimensions(containerRef);

	const allScreens = useMemo(
		() => getSharedScreens(participants, callStates),
		[callStates, participants]
	);
	const numberOfScreens = size(allScreens);

	const { rows, columns } = useMemo(
		() => getStageGrid(dimensions, numberOfScreens),
		[dimensions, numberOfScreens]
	);

	const totalRows = Math.ceil(numberOfScreens / columns);
	const pagination = usePagination(totalRows, rows, rows);
	// When some shares stop, the index is updated only after a render
	const firstRow = Math.min(pagination.rowIndex, Math.max(0, totalRows - rows));

	const screens = useMemo(
		() => allScreens.slice(firstRow * columns, (firstRow + rows) * columns),
		[allScreens, columns, firstRow, rows]
	);

	return hasStage ? { screens, rows, columns, pagination } : undefined;
};

export default useScreensStage;
