/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
	concat,
	filter,
	find,
	forEach,
	indexOf,
	last,
	map,
	min,
	range,
	sortBy,
	split,
	without
} from 'lodash';

import { dateToTimestamp } from './dateUtils';
import { CARBONIO_PATH, MEETINGS_PATH } from '../constants/appConstants';
import audioOff from '../meetings/assets/AudioOFF.mp3';
import audioOn from '../meetings/assets/AudioON.mp3';
import meetingIn from '../meetings/assets/MeetingIN.mp3';
import raiseHandSound from '../meetings/assets/raiseHand.mp3';
import screenshareOn from '../meetings/assets/ScreenShareON.mp3';
import waitingUserSound from '../meetings/assets/waitingUserOnQueue.mp3';
import { PinnedTile, STREAM_TYPE, TileData } from '../types/store/ActiveMeetingTypes';
import { ParticipantCallState } from '../types/store/MeetingMediaTypes';
import { MeetingParticipantMap } from '../types/store/MeetingTypes';

export enum MeetingSoundFeedback {
	MEETING_JOIN_NOTIFICATION = 'meetingJoinNotification',
	MEETING_SCREENSHARE_NOTIFICATION = 'meetingScreenshareNotification',
	MEETING_AUDIO_ON = 'meetingAudioOn',
	MEETING_AUDIO_OFF = 'meetingAudioOff',
	NEW_WAITING_USER = 'newWaitingUser',
	NEW_HAND_RAISED = 'newHandRaised'
}

const SOUND_MAP: Record<MeetingSoundFeedback, string> = {
	[MeetingSoundFeedback.MEETING_JOIN_NOTIFICATION]: meetingIn,
	[MeetingSoundFeedback.MEETING_AUDIO_ON]: audioOn,
	[MeetingSoundFeedback.MEETING_AUDIO_OFF]: audioOff,
	[MeetingSoundFeedback.MEETING_SCREENSHARE_NOTIFICATION]: screenshareOn,
	[MeetingSoundFeedback.NEW_WAITING_USER]: waitingUserSound,
	[MeetingSoundFeedback.NEW_HAND_RAISED]: raiseHandSound
};

export const sendAudioFeedback = (type: MeetingSoundFeedback): Promise<void> | undefined => {
	const soundSrc = SOUND_MAP[type];
	if (!soundSrc) return undefined;

	const audio = new Audio(soundSrc);
	audio.volume = 0.5;
	return audio.play();
};

// Same gap, in px, set on the containers of GridMode
const GRID_GAP = 8;

export const maximiseRowsAndColumns = (dimensions: Dimensions, tileWidth: number): Grid => {
	const tileHeight = tileWidth * (9 / 16);
	const rows = Math.floor(dimensions.height / (tileHeight + GRID_GAP));
	const columns = Math.floor(dimensions.width / (tileWidth + GRID_GAP));
	return { rows, columns };
};

// Whether a cell is so close to 16:9 that a camera can cover it losing only a thin border
export const isCloseToWidescreen = ({ width, height }: Dimensions): boolean =>
	height > 0 && Math.abs(width / height / (16 / 9) - 1) <= 0.15;

export const findAllPossiblePairs = (tiles: number): Grid[] => {
	const rowIndices = range(2, tiles + 1);
	const pairs = [{ rows: 1, columns: tiles }];
	forEach(rowIndices, (rows) => {
		const columnIndices = range(1, last(pairs)?.columns);
		forEach(columnIndices, (columns): boolean => {
			if (rows * columns >= tiles) {
				pairs.push({ rows, columns });
				return false;
			}
			return true;
		});
	});
	return pairs;
};

export const calcGrid = (
	dimensions: Dimensions,
	rows: number,
	columns: number
): { area: number; tileWidth: number } => {
	const tilesRatio = (16 * columns) / (9 * rows);
	const containerRatio = dimensions.width / dimensions.height;

	let tileWidth: number;
	let tileHeight: number;
	if (tilesRatio > containerRatio) {
		// Tiles are more wide than tall respect to the container
		tileWidth = (dimensions.width - GRID_GAP * (columns - 1)) / columns;
		tileHeight = tileWidth * (9 / 16);
	} else {
		// Tiles are more tall than wide respect to the container
		tileHeight = (dimensions.height - GRID_GAP * (rows - 1)) / rows;
		tileWidth = tileHeight * (16 / 9);
	}
	return {
		area: tileWidth * tileHeight,
		tileWidth
	};
};

export const maximiseTileSize = (
	dimensions: Dimensions,
	numbersOfTiles: number
): { tileWidth: number; rows: number; columns: number } => {
	const containerArea = dimensions.width * dimensions.height;

	const pairs = findAllPossiblePairs(numbersOfTiles);
	const grid = map(pairs, (pair) => calcGrid(dimensions, pair.rows, pair.columns));
	const voids = map(grid, (tiles) =>
		containerArea - tiles.area > 0 ? containerArea - tiles.area : Infinity
	);

	const minVoid = min(voids);
	const minVoidAxes = pairs[indexOf(voids, minVoid)];
	const minVoidGrid = grid[indexOf(voids, minVoid)];

	return { tileWidth: minVoidGrid.tileWidth, rows: minVoidAxes.rows, columns: minVoidAxes.columns };
};

const MIN_STAGE_TILE_WIDTH = 300;

// The rows and columns of a page of the stage. A page never holds less than the biggest fixed grid,
// so one more screen does not hide the ones already visible.
export const getStageGrid = (dimensions: Dimensions, numberOfScreens: number): Grid => {
	if (numberOfScreens <= 2) return { rows: 1, columns: 2 };
	if (numberOfScreens <= 4) return { rows: 2, columns: 2 };
	if (numberOfScreens <= 6) return { rows: 2, columns: 3 };
	const fullGrid = maximiseRowsAndColumns(dimensions, MIN_STAGE_TILE_WIDTH);
	const rows = Math.max(2, fullGrid.rows);
	const columns = Math.max(3, fullGrid.columns);
	return rows * columns < numberOfScreens
		? { rows, columns }
		: maximiseTileSize(dimensions, numberOfScreens);
};

// From the oldest to the newest. A share that was already running on join starts, for us, on join.
export const getSharedScreens = (
	participants: MeetingParticipantMap | undefined,
	callStates: Record<string, ParticipantCallState> | undefined
): TileData[] => {
	const getScreenSince = (userId: string): string | undefined => callStates?.[userId]?.screenSince;
	return map(
		sortBy(
			filter(participants, ({ userId }) => !!callStates?.[userId]?.screen),
			[
				({ userId }): number => dateToTimestamp(getScreenSince(userId) ?? 0),
				({ joinedAt }): number => dateToTimestamp(joinedAt),
				'userId'
			]
		),
		({ userId }) => ({
			userId,
			type: STREAM_TYPE.SCREEN,
			creationDate: getScreenSince(userId)
		})
	);
};

export const getAutomaticPin = (
	participants: MeetingParticipantMap | undefined,
	callStates: Record<string, ParticipantCallState> | undefined
): PinnedTile | undefined => {
	const newestScreen = last(getSharedScreens(participants, callStates));
	return newestScreen && { ...newestScreen, isAutomatic: true };
};

type Dimensions = {
	width: number;
	height: number;
};

export const orderSpeakingTiles = (
	meetingTiles: TileData[],
	speakingId: string,
	pinnedTile: boolean
): TileData[] => {
	const elementToBeMoved = find(
		meetingTiles,
		(tile) => tile.userId === speakingId && tile.type !== STREAM_TYPE.SCREEN
	);
	if (elementToBeMoved != null) {
		const arrayWithoutElement = without(meetingTiles, elementToBeMoved);
		if (!pinnedTile) {
			// if there's no pinned tile the speaking tile has to be the first on the list
			return concat(elementToBeMoved, arrayWithoutElement);
		}
		// if there's a pinned tile put the speaker on the second position
		arrayWithoutElement.splice(1, 0, elementToBeMoved);
		return arrayWithoutElement;
	}
	return meetingTiles;
};

type Grid = {
	rows: number;
	columns: number;
};

export const freeMediaResources = (streamTrack: MediaStream | null): void => {
	if (streamTrack != null) {
		const tracks = streamTrack.getTracks();
		tracks.forEach((track) => track.stop());
	}
};

export const getWorkerUrl = (): URL =>
	// eslint-disable-next-line @typescript-eslint/ban-ts-comment
	// @ts-ignore
	new URL('../meetings/components/virtualBackground/selfieSegmentationWorker.js', import.meta.url);

export const createMeetingLinkFromOutside = (meetingId: string | undefined): string => {
	const baseURL = split(window.location.href, CARBONIO_PATH);
	return `${baseURL[0]}${CARBONIO_PATH}${MEETINGS_PATH}${meetingId}`;
};

export const getMeetingIdFromLink = (meetingLink: string): string => {
	if (meetingLink.includes(MEETINGS_PATH)) {
		const splitString = split(meetingLink, MEETINGS_PATH);
		return splitString[1];
	}
	return meetingLink;
};
