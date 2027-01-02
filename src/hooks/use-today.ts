import { useSyncExternalStore } from 'react';

import { dayOf } from '@/details/days';

import { watchApp } from './use-app-active';

/** The day it is. An app that was left open overnight finds the new one when it is opened again. */
export const useToday = () => useSyncExternalStore(watchApp, () => dayOf(Date.now()));
