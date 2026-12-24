/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import styled from '@emotion/styled';
import { Container, Shimmer } from '@zextras/carbonio-design-system';
import { useTranslation } from 'react-i18next';

import TileAvatarComponent from './TileAvatarComponent';
import TileHoverContainer, { HoverContainer } from './TileHoverContainer';
import TileUserInfo from './TileUserInfo';
import TileZoomControls from './TileZoomControls';
import useContainerDimensions from '../../../hooks/useContainerDimensions';
import useMuteForAll from '../../../hooks/useMuteForAll';
import usePinnedTile from '../../../hooks/usePinnedTile';
import useZoomPan from '../../../hooks/useZoomPan';
import { TOP_RUNG } from '../../../network/webRTC/inboundQualityController';
import { ceilingRungForHeight } from '../../../network/webRTC/tileCeiling';
import {
	getUserIsTalking,
	getStream,
	getUserHasHandRaised
} from '../../../store/selectors/ActiveMeetingSelectors';
import {
	getParticipantAudioStatus,
	getParticipantVideoStatus
} from '../../../store/selectors/MeetingSelectors';
import { getUserId } from '../../../store/selectors/SessionSelectors';
import useStore from '../../../store/Store';
import { Z_INDEX_RANK } from '../../../types/generics';
import { STREAM_TYPE } from '../../../types/store/ActiveMeetingTypes';
import { isCloseToWidescreen } from '../../../utils/MeetingsUtils';
import { MIN_SCALE } from '../../../utils/zoomUtils';

const SCREEN_MAX_SCALE = 4;
// Cameras are sent at 720p at most, a bigger zoom would only show the blur
const CAMERA_MAX_SCALE = 2;

type modalTileProps = {
	streamRef: React.MutableRefObject<HTMLVideoElement | null>;
	streamMuted: boolean;
	videoStreamEnabled: boolean;
	audioStreamEnabled: boolean;
};

type TileProps = {
	userId: string | undefined;
	meetingId: string | undefined;
	isScreenShare?: boolean;
	modalProps?: modalTileProps;
	isPip?: boolean;
	// Take the whole container instead of a 16:9 box with rounded corners, and allow to zoom the video
	fill?: boolean;
};

const CustomTile = styled(Container)<{
	$isHovering: boolean;
	$isPip: boolean;
	$fill: boolean;
	$isZoomable: boolean;
	$isZoomed: boolean;
}>`
	position: relative;
	${({ $fill }): string =>
		$fill ? 'height: 100%;' : 'aspect-ratio: 16/9; height: auto; border-radius: 0.5rem;'}
	min-width: 9.375rem;
	&:hover {
		${HoverContainer} {
			opacity: ${({ $isHovering, $isPip }): number => (!$isPip && $isHovering ? 1 : 0)};
			${({ $fill }): string | false => $fill && 'background: none;'}
		}
	}
	${({ $isZoomable }): string | false =>
		$isZoomable && 'overflow: hidden; touch-action: none; user-select: none;'}
	${({ $isZoomed }): string | false => $isZoomed && 'cursor: grab;'}
	&:focus {
		outline: none;
	}
	&:focus-visible::after {
		content: '';
		position: absolute;
		inset: 0;
		border: 0.125rem solid ${({ theme }): string => theme.palette.primary.regular};
		pointer-events: none;
		z-index: ${Z_INDEX_RANK.TILE_HOVER};
	}
`;

// Drawn inside the tile and above the video, so it is not clipped when the tile touches the window edge
const TileOutline = styled.div<{ $isHandRaised: boolean }>`
	position: absolute;
	inset: 0;
	border-radius: inherit;
	outline: 0.125rem solid
		${({ $isHandRaised, theme }): string =>
			$isHandRaised ? theme.palette.warning.regular : theme.palette.success.regular};
	outline-offset: -0.125rem;
	pointer-events: none;
	z-index: ${Z_INDEX_RANK.TILE_INFO};
`;

const CustomShimmer = styled(Shimmer.Logo)`
	position: absolute;
	z-index: ${Z_INDEX_RANK.TILE_SHIMMER};
	animation-duration: 3s;
`;

const CustomContainer = styled(Container)`
	position: absolute;
`;

const VideoEl = styled.video<{
	$cover: boolean;
	$fill: boolean;
}>`
	object-fit: ${({ $cover }): string => ($cover ? 'cover' : 'contain')};
	${({ $fill }): string =>
		$fill
			? 'width: 100%; height: 100%; min-height: 0;'
			: 'aspect-ratio: 16/9; width: inherit; border-radius: 0.5rem;'}
	z-index: ${Z_INDEX_RANK.TILE_VIDEO};
`;

const Tile: React.FC<TileProps> = ({
	userId,
	meetingId,
	isScreenShare,
	modalProps,
	isPip,
	fill = false
}) => {
	const [t] = useTranslation();
	const zoomableTileLabel = t(
		'meeting.zoom.tile',
		'Video. Press plus or minus to zoom, zero to reset the zoom and the arrows to move'
	);

	const audioStatus = useStore((store) => getParticipantAudioStatus(store, meetingId, userId));
	const videoStatus = useStore((store) => getParticipantVideoStatus(store, meetingId, userId));
	const userIsTalking = useStore((store) => getUserIsTalking(store, userId ?? ''));
	const userHasHandRaised = useStore((store) => getUserHasHandRaised(store, userId ?? ''));
	const videoStream = useStore((store) =>
		getStream(
			store,
			meetingId ?? '',
			userId ?? '',
			!isScreenShare ? STREAM_TYPE.VIDEO : STREAM_TYPE.SCREEN
		)
	);

	const [isHoovering, setIsHoovering] = useState<boolean>(false);
	const [isStreamLoading, setIsStreamLoading] = useState<boolean>(true);
	const [isPortraitVideo, setIsPortraitVideo] = useState<boolean>(false);

	const streamRef = useRef<null | HTMLVideoElement>(null);
	const hoverRef = useRef<HTMLDivElement>(null);
	const timeout = useRef<NodeJS.Timeout>();

	const { canUsePinFeature, isPinned } = usePinnedTile(
		meetingId ?? '',
		userId ?? '',
		isScreenShare
	);

	const videoSimulcastTiers = useStore((store) => store.session.attributes?.videoSimulcastTiers);
	const setTileCeiling = useStore((store) => store.setTileCeiling);
	const removeTileCeiling = useStore((store) => store.removeTileCeiling);
	const myUserId = useStore(getUserId);
	// The self tile has no inbound feed (own video is local/outbound), so the controller never reads a
	// ceiling for it — skip measuring/publishing it entirely.
	const isLocalUser = userId != null && userId === myUserId;
	// The PiP tile duplicates a main-view tile of the same user, which owns the per-feed ceiling key.
	const publishesCeiling = !isScreenShare && !isLocalUser && !isPip;
	const lastCeilingRung = useRef<number>();

	const { muteForAllHasToAppear } = useMuteForAll(meetingId, userId);

	const audioStreamEnabled = useMemo(() => {
		if (modalProps) return modalProps.audioStreamEnabled;
		if (isScreenShare) return true;
		return audioStatus;
	}, [audioStatus, isScreenShare, modalProps]);

	const videoStreamEnabled = useMemo(() => {
		if (modalProps) {
			return modalProps.videoStreamEnabled;
		}
		if (isScreenShare) return true;
		return videoStatus;
	}, [isScreenShare, modalProps, videoStatus]);

	const tileDimensions = useContainerDimensions(hoverRef);
	const coversTile =
		!isScreenShare && !isPortraitVideo && (!fill || isCloseToWidescreen(tileDimensions));

	const isZoomable = fill && !!videoStreamEnabled;
	const { zoom, zoomIn, zoomOut, reset } = useZoomPan({
		tileRef: hoverRef,
		videoRef: streamRef,
		enabled: isZoomable,
		maxScale: isScreenShare ? SCREEN_MAX_SCALE : CAMERA_MAX_SCALE,
		cover: coversTile
	});
	const isZoomed = zoom.scale > MIN_SCALE;

	useEffect(() => reset(), [isScreenShare, reset, userId, videoStream]);

	useEffect(() => {
		if (!isPinned) reset();
	}, [isPinned, reset]);

	const showOutline = !isPip && !isScreenShare && (userIsTalking || userHasHandRaised);

	const showHoverContainer = useMemo(
		() => !modalProps && !isPip && (canUsePinFeature || muteForAllHasToAppear),
		[canUsePinFeature, isPip, modalProps, muteForAllHasToAppear]
	);

	const handleHoverMouseMove = useCallback(() => {
		clearTimeout(timeout.current);
		setIsHoovering(true);

		timeout.current = setTimeout(() => {
			setIsHoovering(false);
		}, 2000);
	}, []);

	useEffect(() => {
		if (streamRef?.current) {
			if (videoStream?.active && (videoStatus || isScreenShare)) {
				streamRef.current.srcObject = videoStream;
			} else {
				streamRef.current.srcObject = null;
			}
		}
	}, [isScreenShare, videoStatus, videoStream]);

	useEffect(() => {
		let elRef: React.RefObject<HTMLDivElement> | null = hoverRef;
		if (elRef?.current) {
			elRef.current.addEventListener('mousemove', handleHoverMouseMove);
		}

		return (): void => {
			if (elRef?.current) {
				elRef.current.removeEventListener('mousemove', handleHoverMouseMove);
				elRef = null;
			}
		};
	}, [handleHoverMouseMove]);

	const handleLoadedData = useCallback((e: React.SyntheticEvent<HTMLVideoElement>) => {
		const video = e.currentTarget;
		if (video.videoHeight && video.videoWidth) {
			setIsPortraitVideo(video.videoHeight / video.videoWidth > 1.3);
		}
		setIsStreamLoading(false);
	}, []);

	useEffect(
		() => (): void => {
			timeout.current && clearTimeout(timeout.current);
		},
		[]
	);

	// Webcam tiles publish a per-feed downlink ceiling from their rendered size: the inbound controller
	// never requests a tier bigger than the tile needs. Featured tiles (pinned / fullscreen / zoomed)
	// are never capped; central tiles are naturally large enough to resolve to the top tier.
	// Screen tiles are not measured. The ceiling is published only by the ResizeObserver, which delivers
	// the settled (post-layout) size; the controller defers a feed's first request until the ceiling
	// exists, so an eager pre-layout measurement is not needed (it would publish a transient wrong tier).
	const isFeaturedTile = isPinned || !!modalProps || isZoomed;
	useEffect(() => {
		if (!publishesCeiling || !meetingId || !userId) return undefined;
		const tileEl = hoverRef.current;
		if (!tileEl) return undefined;
		const key = `${userId}-${STREAM_TYPE.VIDEO}`;
		lastCeilingRung.current = undefined;
		const publishCeiling = (): void => {
			let rung: number;
			if (isFeaturedTile) {
				rung = TOP_RUNG;
			} else {
				const renderedHeight = tileEl.getBoundingClientRect().height;
				if (renderedHeight <= 0) return; // pre-layout / hidden: wait for a real size
				rung = ceilingRungForHeight(renderedHeight, window.devicePixelRatio, videoSimulcastTiers);
			}
			if (rung === lastCeilingRung.current) return;
			lastCeilingRung.current = rung;
			setTileCeiling(meetingId, key, rung);
		};
		const observer = new ResizeObserver(publishCeiling);
		observer.observe(tileEl);
		return (): void => observer.disconnect();
	}, [isFeaturedTile, meetingId, publishesCeiling, setTileCeiling, userId, videoSimulcastTiers]);

	// Prune this feed's ceiling when the tile unmounts (user left / off-page) so the map mirrors the tiles
	// in the call. A webcam turned off keeps its tile mounted, so its ceiling stays (re-used on video return).
	useEffect(() => {
		if (!publishesCeiling || !meetingId || !userId) return undefined;
		const key = `${userId}-${STREAM_TYPE.VIDEO}`;
		return (): void => removeTileCeiling(meetingId, key);
	}, [meetingId, publishesCeiling, removeTileCeiling, userId]);

	return (
		<CustomTile
			background={'text'}
			data-testid="tile"
			width="100%"
			ref={hoverRef}
			$isHovering={isHoovering}
			$isPip={!!isPip}
			$fill={fill}
			$isZoomable={isZoomable}
			$isZoomed={isZoomed}
			{...(isZoomable && { tabIndex: 0, role: 'group', 'aria-label': zoomableTileLabel })}
			borderRadius={fill ? 'none' : 'regular'}
		>
			{showOutline && <TileOutline data-testid="tile_outline" $isHandRaised={userHasHandRaised} />}
			{showHoverContainer && (
				<TileHoverContainer
					meetingId={meetingId}
					userId={userId}
					isScreenShare={isScreenShare}
					isHoovering={isHoovering}
				/>
			)}
			<TileUserInfo
				meetingId={meetingId}
				userId={userId}
				videoStreamEnabled={videoStreamEnabled}
				audioStreamEnabled={audioStreamEnabled}
				isScreenShare={isScreenShare}
				isHandRaised={userHasHandRaised}
			/>
			<VideoEl
				playsInline
				autoPlay
				muted={modalProps ? modalProps.streamMuted : true}
				controls={false}
				ref={modalProps ? modalProps.streamRef : streamRef}
				$cover={coversTile}
				$fill={fill}
				style={
					isZoomed
						? { transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }
						: undefined
				}
				onLoadedData={handleLoadedData}
			/>
			{isZoomable && (
				<TileZoomControls scale={zoom.scale} zoomIn={zoomIn} zoomOut={zoomOut} reset={reset} />
			)}
			{!videoStreamEnabled && (
				<CustomContainer data-testid="avatar_box">
					<TileAvatarComponent userId={userId} />
				</CustomContainer>
			)}
			{videoStreamEnabled && isStreamLoading && <CustomShimmer width="100%" height="100%" />}
		</CustomTile>
	);
};

export default Tile;
