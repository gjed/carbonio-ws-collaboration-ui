/*
 * SPDX-FileCopyrightText: 2023 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import React, { useCallback, useMemo, useState } from 'react';

import styled from '@emotion/styled';
import { Container } from '@zextras/carbonio-design-system';
import { map, pull, takeRight } from 'lodash';

import MeetingBubble from './MeetingBubble';
import useEventListener, { EventName, NewMessageEvent } from '../../../hooks/useEventListener';
import { Z_INDEX_RANK } from '../../../types/generics';
import { MessageType } from '../../../types/store/ChatsRegistryTypes';

const MAX_BUBBLES = 3;

// Anchored above the action bar and the zoom controls and beside the sidebar toggle, with the most recent message at the bottom
const WrapperContainer = styled(Container)<{ $messageIdsList: string[] }>`
	position: absolute;
	bottom: 9.5rem;
	left: 3.25rem;
	z-index: ${Z_INDEX_RANK.BUBBLE_WRAPPER};
	width: ${({ $messageIdsList }): string => ($messageIdsList.length !== 0 ? '23.125rem' : '0')};
`;

const BubblesWrapper = (): JSX.Element => {
	const [messageIdsList, setMessageIdsList] = useState<string[]>([]);

	const newMessageHandler = useCallback(
		(event: CustomEvent<NewMessageEvent['data']> | undefined) => {
			if (event?.detail.type === MessageType.TEXT_MSG) {
				setMessageIdsList((oldState) => takeRight([...oldState, event.detail.id], MAX_BUBBLES));
			}
		},
		[]
	);

	const handleBubbleRemove = useCallback((messageIdToRemove: string) => {
		setMessageIdsList((oldState) => {
			const newState = [...oldState];
			pull(newState, messageIdToRemove);
			return newState;
		});
	}, []);

	const Bubbles = useMemo(
		() =>
			map(messageIdsList, (messageId) => (
				<MeetingBubble
					messageId={messageId}
					handleBubbleRemove={handleBubbleRemove}
					key={messageId}
				/>
			)),
		[handleBubbleRemove, messageIdsList]
	);

	useEventListener(EventName.NEW_MESSAGE, newMessageHandler);

	return (
		<WrapperContainer
			height="fit"
			mainAlignment={'flex-end'}
			crossAlignment={'flex-start'}
			$messageIdsList={messageIdsList}
		>
			{Bubbles}
		</WrapperContainer>
	);
};

export default BubblesWrapper;
