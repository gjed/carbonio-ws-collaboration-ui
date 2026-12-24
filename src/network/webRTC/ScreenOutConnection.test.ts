/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { waitFor } from '@testing-library/react';

import ScreenOutConnection from './ScreenOutConnection';
import * as UserMediaManager from '../../utils/UserMediaManager';

describe('ScreenOutConnection', () => {
	test('the browser is told to keep the details of the shared screen', async () => {
		const track = { contentHint: '' } as MediaStreamTrack;
		vi.spyOn(UserMediaManager, 'getScreenStream').mockResolvedValue({
			getVideoTracks: () => [track]
		} as unknown as MediaStream);

		new ScreenOutConnection('meetingId').startScreenShare();

		await waitFor(() => expect(track.contentHint).toBe('detail'));
	});
});
