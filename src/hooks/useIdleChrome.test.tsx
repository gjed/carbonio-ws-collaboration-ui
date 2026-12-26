/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import React, { useRef } from 'react';

import { act, fireEvent, screen } from '@testing-library/react';

import useIdleChrome, { IDLE_CHROME_ATTRIBUTE, OPEN_MENU_ATTRIBUTE } from './useIdleChrome';
import { setup } from '../tests/test-utils';
import { fadeWhenIdle } from '../utils/styleUtils';

const Meeting = ({ isMenuOpen = false }): React.JSX.Element => {
	const rootRef = useRef<HTMLDivElement>(null);
	const isVisible = useIdleChrome(rootRef);
	return (
		<>
			<div ref={rootRef}>
				<div data-testid="video" />
				<textarea />
				<div
					data-testid="controls"
					{...IDLE_CHROME_ATTRIBUTE}
					{...(isMenuOpen && OPEN_MENU_ATTRIBUTE)}
					style={{ visibility: isVisible ? 'visible' : 'hidden' }}
				>
					<button type="button">Mute</button>
				</div>
			</div>
			<div data-testid="menu" />
		</>
	);
};

const wait = (ms: number): void =>
	act(() => {
		vi.advanceTimersByTime(ms);
	});

const pointer = (type: string, element: Element, pointerType: string): void => {
	const event = new MouseEvent(type, { bubbles: true });
	Object.defineProperty(event, 'pointerType', { value: pointerType });
	fireEvent(element, event);
};

const setupIdle = (): void => {
	setup(<Meeting />);
	wait(2500);
	expect(screen.getByTestId('controls')).not.toBeVisible();
};

describe('useIdleChrome', () => {
	test('the controls are visible at first and disappear when the user is idle', () => {
		setup(<Meeting />);
		expect(screen.getByTestId('controls')).toBeVisible();
		wait(2500);
		expect(screen.getByTestId('controls')).not.toBeVisible();
	});

	test('a mouse movement shows the controls, and each one postpones their disappearance', () => {
		setupIdle();
		pointer('pointermove', screen.getByTestId('video'), 'mouse');
		expect(screen.getByTestId('controls')).toBeVisible();
		wait(1500);
		pointer('pointermove', screen.getByTestId('video'), 'mouse');
		wait(1500);
		expect(screen.getByTestId('controls')).toBeVisible();
		wait(1000);
		expect(screen.getByTestId('controls')).not.toBeVisible();
	});

	test('a touch shows the controls, which disappear even if the touch was on them', () => {
		setupIdle();
		pointer('pointerdown', screen.getByTestId('video'), 'touch');
		expect(screen.getByTestId('controls')).toBeVisible();
		pointer('pointerdown', screen.getByText('Mute'), 'touch');
		wait(2500);
		expect(screen.getByTestId('controls')).not.toBeVisible();
	});

	test('after a touch the controls stay visible until the open menu is closed', () => {
		const { rerender } = setup(<Meeting isMenuOpen />);
		pointer('pointerdown', screen.getByText('Mute'), 'touch');
		wait(10000);
		expect(screen.getByTestId('controls')).toBeVisible();
		rerender(<Meeting />);
		wait(2500);
		expect(screen.getByTestId('controls')).not.toBeVisible();
	});

	test('a mouse which leaves an open menu lets the controls disappear', () => {
		setup(<Meeting isMenuOpen />);
		pointer('pointermove', screen.getByTestId('video'), 'mouse');
		wait(2500);
		expect(screen.getByTestId('controls')).not.toBeVisible();
	});

	test.each(['Mute', 'menu'])('the controls stay visible while the mouse is on %s', (target) => {
		setupIdle();
		pointer('pointermove', screen.queryByTestId(target) ?? screen.getByText(target), 'mouse');
		wait(10000);
		expect(screen.getByTestId('controls')).toBeVisible();
		pointer('pointermove', screen.getByTestId('video'), 'mouse');
		wait(2500);
		expect(screen.getByTestId('controls')).not.toBeVisible();
	});

	test('the controls stay visible while the keyboard focus is on them', () => {
		setupIdle();
		fireEvent.keyDown(document.body, { key: 'Tab' });
		expect(screen.getByTestId('controls')).toBeVisible();
		act(() => screen.getByText('Mute').focus());
		wait(10000);
		expect(screen.getByTestId('controls')).toBeVisible();
	});

	test('the controls disappear if they have the focus because of a click', () => {
		setupIdle();
		pointer('pointerdown', screen.getByText('Mute'), 'mouse');
		act(() => screen.getByText('Mute').focus());
		pointer('pointermove', screen.getByTestId('video'), 'mouse');
		wait(2500);
		expect(screen.getByTestId('controls')).not.toBeVisible();
	});

	test('typing a message does not show the controls', () => {
		setupIdle();
		fireEvent.keyDown(screen.getByRole('textbox'), { key: 'a' });
		expect(screen.getByTestId('controls')).not.toBeVisible();
	});

	test('no listener is left after the unmount', () => {
		const added = vi.spyOn(document, 'addEventListener');
		const removed = vi.spyOn(document, 'removeEventListener');
		const { unmount } = setup(<Meeting />);
		const isIdleListener = ([type]: unknown[]): boolean =>
			['pointermove', 'pointerdown', 'focusin'].includes(type as string);
		const idleListeners = added.mock.calls.filter(isIdleListener).map(([, fn]) => fn);
		pointer('pointermove', screen.getByTestId('video'), 'mouse');
		expect(added.mock.calls.filter(isIdleListener)).toHaveLength(idleListeners.length);
		unmount();
		const removedListeners = removed.mock.calls.map(([, fn]) => fn);
		idleListeners.forEach((fn) => expect(removedListeners).toContain(fn));
	});
});

describe('fadeWhenIdle', () => {
	test('a hidden element can not be focused', () => {
		expect(fadeWhenIdle({ $isVisible: false })).toContain('visibility: hidden');
		expect(fadeWhenIdle({ $isVisible: true })).toContain('visibility: visible');
	});
});
