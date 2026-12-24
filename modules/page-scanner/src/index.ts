import { NitroModules } from 'react-native-nitro-modules';

import type { PageScanner } from './specs/page-scanner.nitro';

export type { PageCorners, PageLook, PagePoint, PageSize } from './specs/page-scanner.nitro';

export const pageScanner = NitroModules.createHybridObject<PageScanner>('PageScanner');
