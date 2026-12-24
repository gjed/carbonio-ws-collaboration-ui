/*
 * SPDX-FileCopyrightText: 2024 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import React from 'react';

import styled from '@emotion/styled';

import { useIsChromeVisible } from '../../hooks/useIdleChrome';
import { getCustomLogo } from '../../store/selectors/SessionSelectors';
import useStore from '../../store/Store';
import { fadeWhenIdle } from '../../utils/styleUtils';
import defaultLogo from '../assets/Logo.png';

const LogoApp = styled.img<{ $isVisible: boolean }>`
	position: absolute;
	width: 9.625rem;
	height: auto;
	object-fit: contain;
	z-index: 39;
	pointer-events: none;
	${fadeWhenIdle}
`;

const Logo = ({ top = '1rem', left = '1rem' }: { top?: string; left?: string }): JSX.Element => {
	const customLogo = useStore(getCustomLogo);
	const isVisible = useIsChromeVisible();
	return <LogoApp src={customLogo || defaultLogo} style={{ top, left }} $isVisible={isVisible} />;
};

export default Logo;
