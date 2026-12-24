/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

type Size = { width: number; height: number };

export type Point = { x: number; y: number };

// The offset and every point are in px from the center of the tile
export type Zoom = { scale: number; x: number; y: number };

export type ZoomBounds = { tile: Size; picture: Size; maxScale: number };

export const MIN_SCALE = 1;

export const NO_ZOOM: Zoom = { scale: MIN_SCALE, x: 0, y: 0 };

const clamp = (value: number, limit: number): number => Math.min(limit, Math.max(-limit, value));

// Size of the picture inside the tile at 1x, without the black bars
export const getPictureSize = (tile: Size, video: Size, cover: boolean): Size => {
	if (cover || !video.width || !video.height) return tile;
	const ratio = Math.min(tile.width / video.width, tile.height / video.height);
	return { width: video.width * ratio, height: video.height * ratio };
};

// Keeps the scale in its range and the edges of the picture out of the tile. On an axis where the
// picture is smaller than the tile there is nothing to pan, so it stays centered.
export const clampZoom = ({ scale, x, y }: Zoom, { tile, picture, maxScale }: ZoomBounds): Zoom => {
	const newScale = Math.min(maxScale, Math.max(MIN_SCALE, scale));
	return {
		scale: newScale,
		x: clamp(x, Math.max(0, (picture.width * newScale - tile.width) / 2)),
		y: clamp(y, Math.max(0, (picture.height * newScale - tile.height) / 2))
	};
};

export const pan = (zoom: Zoom, delta: Point, bounds: ZoomBounds): Zoom =>
	clampZoom({ ...zoom, x: zoom.x + delta.x, y: zoom.y + delta.y }, bounds);

// Changes the scale moving what is under `from` to `to`. They are the same point unless the fingers
// move while they pinch.
export const zoomAtPoint = (
	zoom: Zoom,
	scale: number,
	bounds: ZoomBounds,
	from: Point,
	to: Point = from
): Zoom => {
	const newScale = Math.min(bounds.maxScale, Math.max(MIN_SCALE, scale));
	const ratio = newScale / zoom.scale;
	return clampZoom(
		{
			scale: newScale,
			x: to.x - (from.x - zoom.x) * ratio,
			y: to.y - (from.y - zoom.y) * ratio
		},
		bounds
	);
};
