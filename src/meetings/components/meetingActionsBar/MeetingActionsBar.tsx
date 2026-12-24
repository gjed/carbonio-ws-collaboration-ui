/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, {
	ReactElement,
	RefObject,
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState
} from 'react';

import styled from '@emotion/styled';
import { Container } from '@zextras/carbonio-design-system';

import CameraButton from './CameraButton';
import LeaveMeetingButton from './LeaveMeetingButton';
import MeetingDuration from './MeetingDuration';
import MicrophoneButton from './MicrophoneButton';
import MoreActionsButton from './MoreActionsButton';
import RaiseHandButton from './RaiseHandButton';
import ScreenShareButton from './ScreenShareButton';
import useContainerDimensions from '../../../hooks/useContainerDimensions';
import {
	IDLE_CHROME_ATTRIBUTE,
	OPEN_MENU_ATTRIBUTE,
	useIsChromeVisible
} from '../../../hooks/useIdleChrome';
import { getUserId } from '../../../store/selectors/SessionSelectors';
import useStore from '../../../store/Store';
import { RouterContext } from '../../contexts/routerContext';
import ConnectionQualityIndicator from '../tile/ConnectionQualityIndicator';

// As wide as the view, so its empty parts let the pointer reach the video under them
const BarContainer = styled(Container)<{ $isVisible: boolean }>`
	position: absolute;
	bottom: 0;
	width: 100%;
	transform: translateY(${({ $isVisible }): string => ($isVisible ? '-1rem' : '5rem')});
	visibility: ${({ $isVisible }): string => ($isVisible ? 'visible' : 'hidden')};
	transition:
		transform 200ms linear,
		visibility 0s linear ${({ $isVisible }): string => ($isVisible ? '0s' : '200ms')};
	z-index: 40;
	pointer-events: none;
`;

const ActionsWrapper = styled(Container)`
	padding: 1rem;
	border-radius: 0.5rem;
	gap: 1rem;
	pointer-events: auto;
	box-shadow: 0 0 10px rgba(0, 0, 0, 0.3);
`;

const SecondActionsWrapper = styled(ActionsWrapper)<{ $compactMode: boolean }>`
	position: absolute;
	right: 3.25rem;
	visibility: ${({ $compactMode }): string => ($compactMode ? 'hidden' : 'inherit')};
`;

type MeetingActionsProps = {
	streamsWrapperRef: RefObject<HTMLDivElement>;
};

const MeetingActionsBar = ({ streamsWrapperRef }: MeetingActionsProps): ReactElement => {
	const { meetingId } = useContext(RouterContext);
	const myUserId = useStore(getUserId);

	const isVisible = useIsChromeVisible();

	const [isAudioListOpen, setIsAudioListOpen] = useState<boolean>(false);
	const [isVideoListOpen, setIsVideoListOpen] = useState<boolean>(false);
	const [compactMode, setCompactMode] = useState<boolean>(false);

	const audioDropdownRef = useRef<HTMLDivElement>(null);
	const videoDropdownRef = useRef<HTMLDivElement>(null);
	const barContainerRef = useRef<HTMLDivElement>(null);
	const centerActionsWrapperRef = useRef<HTMLDivElement>(null);
	const rightActionsWrapperRef = useRef<HTMLDivElement>(null);

	const handleClickOutsideAudioDropdown = useCallback((e: MouseEvent) => {
		if (audioDropdownRef.current && !audioDropdownRef.current.contains(e.target as HTMLElement)) {
			setIsAudioListOpen(false);
		}
	}, []);

	const handleClickOutsideVideoDropdown = useCallback((e: MouseEvent) => {
		if (videoDropdownRef.current && !videoDropdownRef.current.contains(e.target as HTMLElement)) {
			setIsVideoListOpen(false);
		}
	}, []);

	useEffect(() => {
		if (!isVisible) {
			setIsAudioListOpen(false);
			setIsVideoListOpen(false);
		}
	}, [isVisible]);

	useEffect(() => {
		let elRef: React.RefObject<HTMLDivElement> | null = streamsWrapperRef;
		if (elRef.current) {
			if (isAudioListOpen) {
				elRef.current.addEventListener('mousedown', handleClickOutsideAudioDropdown);
			}
			if (isVideoListOpen) {
				elRef.current.addEventListener('mousedown', handleClickOutsideVideoDropdown);
			}
		}

		return (): void => {
			if (elRef?.current) {
				elRef.current.removeEventListener('mousedown', handleClickOutsideAudioDropdown);
				elRef.current.removeEventListener('mousedown', handleClickOutsideVideoDropdown);
				elRef = null;
			}
		};
	}, [
		handleClickOutsideAudioDropdown,
		handleClickOutsideVideoDropdown,
		isAudioListOpen,
		isVideoListOpen,
		streamsWrapperRef
	]);

	const { width: barContainerWidth } = useContainerDimensions(barContainerRef);

	useEffect(() => {
		if (barContainerWidth && centerActionsWrapperRef.current && rightActionsWrapperRef.current) {
			const centerActionsWidth = centerActionsWrapperRef.current.getBoundingClientRect().width;
			const rightActionsWidth = rightActionsWrapperRef.current.getBoundingClientRect().width;
			const sideSpace = (barContainerWidth - centerActionsWidth) / 2;
			setCompactMode(rightActionsWidth > sideSpace);
		}
	}, [barContainerWidth]);

	return (
		<BarContainer
			height="fit"
			$isVisible={isVisible}
			data-testid="meeting-action-bar"
			padding={{ horizontal: compactMode ? '1rem' : '3.25rem' }}
			orientation="horizontal"
			ref={barContainerRef}
			{...((isAudioListOpen || isVideoListOpen) && OPEN_MENU_ATTRIBUTE)}
		>
			<ActionsWrapper
				data-testid="main_actions_wrapper"
				background={'text'}
				width="fit"
				height="fit"
				orientation="horizontal"
				{...IDLE_CHROME_ATTRIBUTE}
				ref={centerActionsWrapperRef}
			>
				<CameraButton
					isVideoListOpen={isVideoListOpen}
					videoDropdownRef={videoDropdownRef}
					setIsVideoListOpen={setIsVideoListOpen}
				/>
				<MicrophoneButton
					audioDropdownRef={audioDropdownRef}
					isAudioListOpen={isAudioListOpen}
					setIsAudioListOpen={setIsAudioListOpen}
				/>
				<ScreenShareButton />
				<RaiseHandButton />
				<MoreActionsButton />
				<ConnectionQualityIndicator meetingId={meetingId} userId={myUserId} />
				{compactMode && (
					<>
						<MeetingDuration meetingId={meetingId} />
						<LeaveMeetingButton isHoovering={isVisible} oneClickLeave />
					</>
				)}
			</ActionsWrapper>
			<SecondActionsWrapper
				data-testid="second_actions_wrapper"
				background={'text'}
				width="fit"
				height="fit"
				orientation="horizontal"
				{...IDLE_CHROME_ATTRIBUTE}
				ref={rightActionsWrapperRef}
				$compactMode={compactMode}
			>
				<MeetingDuration meetingId={meetingId} />
				<LeaveMeetingButton isHoovering={isVisible} />
			</SecondActionsWrapper>
		</BarContainer>
	);
};

export default MeetingActionsBar;
