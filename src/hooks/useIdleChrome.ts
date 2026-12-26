/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { createContext, RefObject, useContext, useEffect, useState } from 'react';

const IDLE_TIMEOUT = 2000;

// Set on the elements which keep the controls visible while the pointer or the keyboard focus is on them
export const IDLE_CHROME_ATTRIBUTE = { 'data-idle-chrome': true };

// Set while a menu is open: a finger does not rest on it, so on a touch screen nothing else tells that
// the user is reading it
export const OPEN_MENU_ATTRIBUTE = { 'data-idle-chrome-open-menu': true };

// Visible by default, so a control rendered outside a meeting view never disappears
export const IdleChromeContext = createContext(true);

export const useIsChromeVisible = (): boolean => useContext(IdleChromeContext);

// Tells whether the controls laid over the meeting have to be visible: any activity of the user
// shows them and they disappear together when the user is idle.
const useIdleChrome = (rootRef: RefObject<HTMLElement>): boolean => {
	const [isVisible, setIsVisible] = useState(true);

	useEffect(() => {
		const root = rootRef.current;
		if (!root) return undefined;
		const { ownerDocument } = root;

		let timeout: ReturnType<typeof setTimeout>;
		let hoveredElement: Element | null = null;
		let isUsingKeyboard = false;
		let isUsingTouch = false;

		// Menus and modals are rendered outside the meeting view
		const isChrome = (element: Element | null): boolean =>
			!!element?.isConnected &&
			element !== ownerDocument.body &&
			element !== ownerDocument.documentElement &&
			(!root.contains(element) || !!element.closest('[data-idle-chrome]'));

		const hideWhenIdle = (): void => {
			clearTimeout(timeout);
			timeout = setTimeout(() => {
				if (
					isChrome(hoveredElement) ||
					(isUsingKeyboard && isChrome(ownerDocument.activeElement)) ||
					(isUsingTouch && root.querySelector('[data-idle-chrome-open-menu]'))
				) {
					hideWhenIdle();
				} else {
					setIsVisible(false);
				}
			}, IDLE_TIMEOUT);
		};

		const show = (): void => {
			setIsVisible(true);
			hideWhenIdle();
		};

		const handlePointer = (event: PointerEvent): void => {
			// A finger does not rest on an element as a mouse does
			isUsingTouch = event.pointerType === 'touch';
			hoveredElement = isUsingTouch ? null : (event.target as Element);
			if (event.type === 'pointerdown') isUsingKeyboard = false;
			show();
		};

		const handlePointerLeave = (): void => {
			hoveredElement = null;
		};

		const handleKeyDown = (event: KeyboardEvent): void => {
			isUsingKeyboard = true;
			const isTyping = !!(event.target as Element).closest?.('input, textarea');
			// Tab has to show the controls before the focus moves, hidden ones can't receive it
			if (!isTyping || event.key === 'Tab') show();
		};

		hideWhenIdle();
		ownerDocument.addEventListener('pointermove', handlePointer);
		ownerDocument.addEventListener('pointerdown', handlePointer);
		ownerDocument.documentElement.addEventListener('pointerleave', handlePointerLeave);
		ownerDocument.addEventListener('keydown', handleKeyDown, true);
		ownerDocument.addEventListener('focusin', show);

		return (): void => {
			clearTimeout(timeout);
			ownerDocument.removeEventListener('pointermove', handlePointer);
			ownerDocument.removeEventListener('pointerdown', handlePointer);
			ownerDocument.documentElement.removeEventListener('pointerleave', handlePointerLeave);
			ownerDocument.removeEventListener('keydown', handleKeyDown, true);
			ownerDocument.removeEventListener('focusin', show);
		};
	}, [rootRef]);

	return isVisible;
};

export default useIdleChrome;
