/*
 * SPDX-FileCopyrightText: 2026 Zextras <https://www.zextras.com>
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { common, createLowlight } from 'lowlight';

// kept apart from HighlightedCode so that lowlight ends in a chunk of its own
export default createLowlight(common);
