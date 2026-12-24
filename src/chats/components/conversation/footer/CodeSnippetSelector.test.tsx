/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React from 'react';

import { act, createEvent, fireEvent, screen, waitFor } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';

import { createCodeEditor } from './codeEditor';
import ConversationFooter from './ConversationFooter';
import { MESSAGE_CHAR_LIMIT } from '../../../../constants/messageConstants';
import { xmppClient } from '../../../../network/xmpp/XMPPClient';
import useStore from '../../../../store/Store';
import {
	createMockAttributesList,
	createMockFileToUpload,
	createMockRoom,
	createMockTextMessage,
	createMockUser
} from '../../../../tests/createMock';
import { setup } from '../../../../tests/test-utils';
import { messageActionType } from '../../../../types/store/ActiveConversationTypes';
import { UserType } from '../../../../types/store/UserTypes';
import { BrowserUtils } from '../../../../utils/BrowserUtils';
import Chat from '../Chat';

// Monaco needs a real browser
vi.mock('./codeEditor', () => ({ createCodeEditor: vi.fn() }));

const room = createMockRoom({ id: 'roomId' });
const message = createMockTextMessage({ roomId: room.id, from: 'otherUser' });
const me = createMockUser({ id: 'me', name: 'Me' });

const insertCodeIcon = 'icon: CodeOutline';
const editor = { setLanguage: vi.fn(), setDarkTheme: vi.fn(), dispose: vi.fn() };

const openDialog = async (user: UserEvent): Promise<void> => {
	vi.mocked(createCodeEditor).mockReturnValue(editor);
	await user.click(screen.getByTestId(insertCodeIcon));
	await waitFor(() => expect(createCodeEditor).toHaveBeenCalled());
};

const writeCode = (code: string): void => {
	act(() => vi.mocked(createCodeEditor).mock.lastCall?.[1].onChange(code));
};

beforeEach(() => {
	const store = useStore.getState();
	store.setLoginInfo({ id: me.id, name: 'Me' });
	store.setUserInfo([me]);
	store.addRooms([room]);
	store.setAttributes(createMockAttributesList({ carbonioWscAttachmentUpload: 'TRUE' }));
});

describe('CodeSnippetSelector', () => {
	test('sends the code as a fenced block with the chosen language', async () => {
		const sendChatMessage = vi.spyOn(xmppClient, 'sendChatMessage').mockReturnValue();
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await openDialog(user);
		await user.click(screen.getByText('Language'));
		await user.click(await screen.findByText('Python'));
		expect(editor.setLanguage).toHaveBeenLastCalledWith('python');
		writeCode('if a:\n\tb()');
		await user.click(screen.getByRole('button', { name: /^send$/i }));

		expect(sendChatMessage).toHaveBeenCalledWith(room.id, '```python\nif a:\n\tb()\n```');
		expect(screen.queryByTestId('codeEditor')).not.toBeInTheDocument();
		expect(editor.dispose).toHaveBeenCalledTimes(1);
	});

	test('keeps the reply reference and the text in the composer', async () => {
		const sendReply = vi.spyOn(xmppClient, 'sendChatMessageReply').mockReturnValue();
		const store = useStore.getState();
		store.newMessage(message);
		store.setReferenceMessage(room.id, {
			messageId: message.id,
			senderId: message.from,
			stanzaId: message.stanzaId,
			actionType: messageActionType.REPLY
		});
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await user.type(screen.getByRole('textbox'), 'draft');
		await openDialog(user);
		writeCode('a');
		await user.click(screen.getByRole('button', { name: /^send$/i }));

		expect(sendReply).toHaveBeenCalledWith(room.id, '```\na\n```', message.from, message.stanzaId);
		expect(useStore.getState().activeConversations[room.id].referenceMessage).toBeUndefined();
		expect(screen.getByRole('textbox')).toHaveValue('draft');
	});

	test('an empty snippet cannot be sent', async () => {
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await openDialog(user);
		writeCode(' \n\t');
		expect(screen.getByRole('button', { name: /^send$/i })).toBeDisabled();
	});

	test('counts the characters of the message, fences included', async () => {
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await openDialog(user);
		writeCode('a'.repeat(MESSAGE_CHAR_LIMIT - 8));
		expect(screen.getByText(`${MESSAGE_CHAR_LIMIT} / ${MESSAGE_CHAR_LIMIT}`)).toBeVisible();
		expect(screen.getByRole('button', { name: /^send$/i })).toBeEnabled();
		writeCode('a'.repeat(MESSAGE_CHAR_LIMIT - 7));
		expect(screen.queryByRole('button', { name: /^send$/i })).not.toBeInTheDocument();
	});

	test('over the limit it attaches the whole snippet as a file', async () => {
		const sendChatMessage = vi.spyOn(xmppClient, 'sendChatMessage').mockReturnValue();
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await openDialog(user);
		writeCode('a'.repeat(5000));
		expect(screen.getByText(/over the limit of 4096 characters. Attach it/i)).toBeVisible();
		await user.click(screen.getByRole('button', { name: /attach as file/i }));

		const [attached] = useStore.getState().activeConversations[room.id].filesToAttach ?? [];
		expect(attached.file.name).toBe('snippet.txt');
		expect(attached.file.size).toBe(5000);
		expect(sendChatMessage).not.toHaveBeenCalled();
		expect(screen.queryByTestId('codeEditor')).not.toBeInTheDocument();
	});

	test('over the limit nothing can be sent when uploads are disabled', async () => {
		useStore
			.getState()
			.setAttributes(createMockAttributesList({ carbonioWscAttachmentUpload: 'FALSE' }));
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await openDialog(user);
		writeCode('a'.repeat(5000));
		expect(screen.getByText('The snippet is over the limit of 4096 characters.')).toBeVisible();
		expect(screen.getByRole('button', { name: /^send$/i })).toBeDisabled();
	});

	test('a guest is not offered the upload', async () => {
		useStore.getState().setUserInfo([{ ...me, type: UserType.GUEST }]);
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await openDialog(user);
		writeCode('a'.repeat(5000));
		expect(screen.queryByRole('button', { name: /attach as file/i })).not.toBeInTheDocument();
	});

	test('a dialog closed without sending opens again with the same code', async () => {
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await openDialog(user);
		writeCode('const a = 1;');
		await user.click(screen.getByTestId('icon: Close'));
		expect(editor.dispose).toHaveBeenCalledTimes(1);
		await user.click(screen.getByTestId(insertCodeIcon));
		await waitFor(() => expect(createCodeEditor).toHaveBeenCalledTimes(2));
		expect(vi.mocked(createCodeEditor).mock.lastCall?.[1].code).toBe('const a = 1;');
	});

	test('comes back when the last attached file is removed', async () => {
		setup(<ConversationFooter roomId={room.id} />);
		const store = useStore.getState();
		const file = createMockFileToUpload();
		act(() => store.addFilesToAttach(room.id, [file]));
		expect(screen.queryByTestId(insertCodeIcon)).not.toBeInTheDocument();
		act(() => store.removeFilesToAttach(room.id, file.fileId));
		expect(screen.getByTestId(insertCodeIcon)).toBeInTheDocument();
	});

	test('a file dragged over the dialog does not reach the chat behind it', async () => {
		const { user } = setup(<Chat roomId={room.id} />);
		await openDialog(user);
		const codeEditor = screen.getByTestId('codeEditor');
		const dataTransfer = { files: [new File(['a'], 'a.txt')] };
		const dragOver = createEvent.dragOver(codeEditor, { dataTransfer });
		const drop = createEvent.drop(codeEditor, { dataTransfer });
		fireEvent(codeEditor, dragOver);
		fireEvent(codeEditor, drop);

		expect(screen.queryByTestId('dropZoneView')).not.toBeInTheDocument();
		// otherwise the browser leaves the page to open the file
		expect(dragOver.defaultPrevented).toBe(true);
		expect(drop.defaultPrevented).toBe(true);
		expect(useStore.getState().activeConversations[room.id]?.filesToAttach).toBeUndefined();

		fireEvent.dragOver(screen.getByRole('textbox'), { dataTransfer });
		expect(screen.getByTestId('dropZoneView')).toBeInTheDocument();
	});

	test('says when the editor cannot be loaded', async () => {
		vi.mocked(createCodeEditor).mockImplementation(() => {
			throw new Error('Controlled error');
		});
		const { user } = setup(<ConversationFooter roomId={room.id} />);
		await user.click(screen.getByTestId(insertCodeIcon));
		expect(await screen.findByText(/could not be loaded/i)).toBeInTheDocument();
	});

	test('is hidden on a mobile browser', () => {
		vi.spyOn(BrowserUtils, 'isMobile').mockReturnValue(true);
		setup(<ConversationFooter roomId={room.id} />);
		expect(screen.queryByTestId(insertCodeIcon)).not.toBeInTheDocument();
	});

	test('is hidden while a message is edited or files are attached', () => {
		const store = useStore.getState();
		store.newMessage(message);
		store.setReferenceMessage(room.id, {
			messageId: message.id,
			senderId: message.from,
			stanzaId: message.stanzaId,
			actionType: messageActionType.EDIT
		});
		setup(<ConversationFooter roomId={room.id} />);
		expect(screen.queryByTestId(insertCodeIcon)).not.toBeInTheDocument();
		act(() => {
			store.unsetReferenceMessage(room.id);
		});
		expect(screen.getByTestId(insertCodeIcon)).toBeInTheDocument();
		act(() => {
			store.addFilesToAttach(room.id, [createMockFileToUpload()]);
		});
		expect(screen.queryByTestId(insertCodeIcon)).not.toBeInTheDocument();
	});
});
