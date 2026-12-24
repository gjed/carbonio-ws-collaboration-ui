/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { clampZoom, getPictureSize, NO_ZOOM, pan, zoomAtPoint, ZoomBounds } from './zoomUtils';

const tile = { width: 1600, height: 900 };
const fullBounds: ZoomBounds = { tile, picture: tile, maxScale: 4 };
// A 4:3 picture, with 200px of black bar on each side
const letterboxedBounds: ZoomBounds = {
	tile,
	picture: { width: 1200, height: 900 },
	maxScale: 4
};

describe('zoomUtils', () => {
	describe('getPictureSize', () => {
		test('a contained picture leaves out the bars at its sides', () => {
			expect(getPictureSize(tile, { width: 800, height: 600 }, false)).toEqual({
				width: 1200,
				height: 900
			});
		});

		test('a contained picture leaves out the bars above and below it', () => {
			expect(getPictureSize(tile, { width: 3200, height: 900 }, false)).toEqual({
				width: 1600,
				height: 450
			});
		});

		test('a covering picture is as big as the tile', () => {
			expect(getPictureSize(tile, { width: 800, height: 600 }, true)).toEqual(tile);
		});

		test('a video without a size yet is as big as the tile', () => {
			expect(getPictureSize(tile, { width: 0, height: 0 }, false)).toEqual(tile);
		});
	});

	describe('clampZoom', () => {
		test.each([
			[0.5, 1],
			[3, 3],
			[9, 4]
		])('scale %d becomes %d', (scale, expected) => {
			expect(clampZoom({ scale, x: 0, y: 0 }, fullBounds).scale).toBe(expected);
		});

		test('there is nothing to pan at 1x', () => {
			expect(clampZoom({ scale: 1, x: 50, y: 50 }, fullBounds)).toEqual(NO_ZOOM);
		});

		test('the picture edges stop at the tile edges', () => {
			expect(clampZoom({ scale: 2, x: 5000, y: -5000 }, fullBounds)).toEqual({
				scale: 2,
				x: 800,
				y: -450
			});
		});

		test('the black bars of a letterboxed picture can not be dragged into the tile', () => {
			// 1200 * 2 = 2400 wide, so 400 exceed on each side of the tile
			expect(clampZoom({ scale: 2, x: 5000, y: 0 }, letterboxedBounds).x).toBe(400);
		});

		test('an axis where the picture is still smaller than the tile stays centered', () => {
			expect(clampZoom({ scale: 1.2, x: 100, y: 1000 }, letterboxedBounds)).toEqual({
				scale: 1.2,
				x: 0,
				y: expect.closeTo(90)
			});
		});
	});

	describe('pan', () => {
		test('moves the picture and stops at its edge', () => {
			const zoomed = { scale: 2, x: 0, y: 0 };
			expect(pan(zoomed, { x: 100, y: -20 }, fullBounds)).toEqual({ scale: 2, x: 100, y: -20 });
			expect(pan(zoomed, { x: 900, y: 0 }, fullBounds).x).toBe(800);
		});
	});

	describe('zoomAtPoint', () => {
		test('what is under the pointer does not move', () => {
			const point = { x: 300, y: -200 };
			const before = { scale: 1.5, x: 40, y: 30 };
			const after = zoomAtPoint(before, 3, fullBounds, point);
			expect((point.x - after.x) / after.scale).toBeCloseTo((point.x - before.x) / before.scale);
			expect((point.y - after.y) / after.scale).toBeCloseTo((point.y - before.y) / before.scale);
		});

		test('zooming in and out at the same point goes back to the start', () => {
			const point = { x: 300, y: -200 };
			const zoomed = zoomAtPoint(NO_ZOOM, 2, fullBounds, point);
			expect(zoomed).toEqual({ scale: 2, x: -300, y: 200 });
			expect(zoomAtPoint(zoomed, 1, fullBounds, point)).toEqual(NO_ZOOM);
		});

		test('at the maximum scale the picture does not drift', () => {
			const zoomed = { scale: 4, x: 100, y: 100 };
			expect(zoomAtPoint(zoomed, 8, fullBounds, { x: 300, y: 300 })).toEqual(zoomed);
		});

		test('moving the fingers while pinching pans the picture', () => {
			const zoomed = { scale: 2, x: 0, y: 0 };
			expect(zoomAtPoint(zoomed, 2, fullBounds, { x: 0, y: 0 }, { x: 50, y: 10 })).toEqual({
				scale: 2,
				x: 50,
				y: 10
			});
		});

		test('zooming on a black bar never leaves a gap', () => {
			const { scale, x } = zoomAtPoint(NO_ZOOM, 2, letterboxedBounds, { x: -790, y: 0 });
			expect((letterboxedBounds.picture.width * scale) / 2 - x).toBeGreaterThanOrEqual(800);
			expect(x).toBe(400);
		});
	});
});
