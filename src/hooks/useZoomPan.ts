/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { RefObject, useCallback, useEffect, useState } from 'react';

import useContainerDimensions from './useContainerDimensions';
import {
	clampZoom,
	getPictureSize,
	NO_ZOOM,
	pan,
	Point,
	Zoom,
	zoomAtPoint,
	ZoomBounds
} from '../utils/zoomUtils';

const BUTTON_STEP = 1.25;
const DOUBLE_CLICK_SCALE = 2;
const CENTER: Point = { x: 0, y: 0 };
// Part of the tile covered by an arrow key
const PAN_STEP = 0.1;
const WHEEL_SPEED = 0.002;
// The pinch of a trackpad arrives as Ctrl+wheel, with much smaller deltas
const PINCH_SPEED = 0.01;
const WHEEL_LINE_HEIGHT = 33;

const PAN_KEYS: Record<string, Point> = {
	ArrowLeft: { x: PAN_STEP, y: 0 },
	ArrowRight: { x: -PAN_STEP, y: 0 },
	ArrowUp: { x: 0, y: PAN_STEP },
	ArrowDown: { x: 0, y: -PAN_STEP }
};

// The events of the trackpad pinch in Safari, which does not send Ctrl+wheel
type GestureEvent = MouseEvent & { scale: number };

type UseZoomPanProps = {
	tileRef: RefObject<HTMLDivElement>;
	videoRef: RefObject<HTMLVideoElement>;
	enabled: boolean;
	maxScale: number;
	// Whether the video covers the tile instead of being entirely shown in it
	cover: boolean;
};

type UseZoomPanReturnType = {
	zoom: Zoom;
	zoomIn: () => void;
	zoomOut: () => void;
	reset: () => void;
};

const isOnControl = (event: Event): boolean =>
	!!(event.target as Element).closest('button, [data-idle-chrome]');

const useZoomPan = ({
	tileRef,
	videoRef,
	enabled,
	maxScale,
	cover
}: UseZoomPanProps): UseZoomPanReturnType => {
	const [zoom, setZoom] = useState<Zoom>(NO_ZOOM);
	const { width, height } = useContainerDimensions(tileRef);

	const getBounds = useCallback((): ZoomBounds => {
		const tile = {
			width: tileRef.current?.clientWidth ?? 0,
			height: tileRef.current?.clientHeight ?? 0
		};
		const video = {
			width: videoRef.current?.videoWidth ?? 0,
			height: videoRef.current?.videoHeight ?? 0
		};
		return { tile, picture: getPictureSize(tile, video, cover), maxScale };
	}, [cover, maxScale, tileRef, videoRef]);

	const reset = useCallback(() => setZoom(NO_ZOOM), []);

	const zoomBy = useCallback(
		(factor: number, from: Point = CENTER, to: Point = from) => {
			const bounds = getBounds();
			setZoom((prev) => zoomAtPoint(prev, prev.scale * factor, bounds, from, to));
		},
		[getBounds]
	);

	const zoomIn = useCallback(() => zoomBy(BUTTON_STEP), [zoomBy]);
	const zoomOut = useCallback(() => zoomBy(1 / BUTTON_STEP), [zoomBy]);

	useEffect(() => {
		if (!enabled) reset();
	}, [enabled, reset]);

	// The limits change with the size of the tile and with the resolution of the video
	useEffect(() => {
		const video = videoRef.current;
		const applyBounds = (): void => {
			const bounds = getBounds();
			setZoom((prev) => (prev.scale === NO_ZOOM.scale ? prev : clampZoom(prev, bounds)));
		};
		applyBounds();
		video?.addEventListener('resize', applyBounds);
		return (): void => video?.removeEventListener('resize', applyBounds);
	}, [getBounds, height, videoRef, width]);

	// Native listeners: React registers the wheel as passive, and its events also bubble from the
	// modals opened by the tile
	useEffect(() => {
		const tile = tileRef.current;
		if (!tile || !enabled) return undefined;

		const pointers = new Map<number, Point>();
		let gestureScale = 1;

		const getPoint = (event: MouseEvent): Point => {
			const rect = tile.getBoundingClientRect();
			return {
				x: event.clientX - rect.left - rect.width / 2,
				y: event.clientY - rect.top - rect.height / 2
			};
		};

		const handleWheel = (event: WheelEvent): void => {
			event.preventDefault();
			const delta =
				event.deltaMode === WheelEvent.DOM_DELTA_LINE
					? event.deltaY * WHEEL_LINE_HEIGHT
					: event.deltaY;
			zoomBy(Math.exp(-delta * (event.ctrlKey ? PINCH_SPEED : WHEEL_SPEED)), getPoint(event));
		};

		const handleGestureStart = (event: Event): void => {
			event.preventDefault();
			gestureScale = 1;
		};

		const handleGestureChange = (event: Event): void => {
			event.preventDefault();
			// The scale is relative to the start of the gesture
			const { scale } = event as GestureEvent;
			// On a touch screen the fingers are also pointers, which already zoom
			if (!pointers.size) zoomBy(scale / gestureScale, getPoint(event as GestureEvent));
			gestureScale = scale;
		};

		const handlePointerDown = (event: PointerEvent): void => {
			if (event.button !== 0 || isOnControl(event)) return;
			pointers.set(event.pointerId, getPoint(event));
			tile.setPointerCapture(event.pointerId);
		};

		const handlePointerMove = (event: PointerEvent): void => {
			const prevPoint = pointers.get(event.pointerId);
			if (!prevPoint) return;
			const point = getPoint(event);
			const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
			pointers.set(event.pointerId, point);
			if (other) {
				const getMiddle = (p: Point): Point => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 });
				// At least 1px, two fingers on the same point would give an infinite scale
				const getDistance = (p: Point): number =>
					Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
				zoomBy(getDistance(point) / getDistance(prevPoint), getMiddle(prevPoint), getMiddle(point));
			} else {
				const delta = { x: point.x - prevPoint.x, y: point.y - prevPoint.y };
				const bounds = getBounds();
				setZoom((prev) => pan(prev, delta, bounds));
			}
		};

		const handlePointerEnd = (event: PointerEvent): void => {
			pointers.delete(event.pointerId);
		};

		const handleDoubleClick = (event: MouseEvent): void => {
			if (isOnControl(event)) return;
			const point = getPoint(event);
			const bounds = getBounds();
			setZoom((prev) =>
				prev.scale > NO_ZOOM.scale ? NO_ZOOM : zoomAtPoint(prev, DOUBLE_CLICK_SCALE, bounds, point)
			);
		};

		const handleKeyDown = (event: KeyboardEvent): void => {
			// Ctrl and + is the zoom of the browser
			if (event.ctrlKey || event.metaKey || event.altKey) return;
			const panStep = PAN_KEYS[event.key];
			if (event.key === '+' || event.key === '=') zoomIn();
			else if (event.key === '-') zoomOut();
			else if (event.key === '0') reset();
			else if (panStep) {
				const bounds = getBounds();
				const delta = { x: panStep.x * bounds.tile.width, y: panStep.y * bounds.tile.height };
				setZoom((prev) => pan(prev, delta, bounds));
			} else return;
			event.preventDefault();
		};

		tile.addEventListener('wheel', handleWheel, { passive: false });
		tile.addEventListener('gesturestart', handleGestureStart);
		tile.addEventListener('gesturechange', handleGestureChange);
		tile.addEventListener('pointerdown', handlePointerDown);
		tile.addEventListener('pointermove', handlePointerMove);
		tile.addEventListener('pointerup', handlePointerEnd);
		tile.addEventListener('pointercancel', handlePointerEnd);
		tile.addEventListener('dblclick', handleDoubleClick);
		tile.addEventListener('keydown', handleKeyDown);

		return (): void => {
			tile.removeEventListener('wheel', handleWheel);
			tile.removeEventListener('gesturestart', handleGestureStart);
			tile.removeEventListener('gesturechange', handleGestureChange);
			tile.removeEventListener('pointerdown', handlePointerDown);
			tile.removeEventListener('pointermove', handlePointerMove);
			tile.removeEventListener('pointerup', handlePointerEnd);
			tile.removeEventListener('pointercancel', handlePointerEnd);
			tile.removeEventListener('dblclick', handleDoubleClick);
			tile.removeEventListener('keydown', handleKeyDown);
		};
	}, [enabled, getBounds, reset, tileRef, zoomBy, zoomIn, zoomOut]);

	return { zoom, zoomIn, zoomOut, reset };
};

export default useZoomPan;
