import type { SyncProblem } from '@/store/sync-status-slice';

import { SyncError } from './sync-once';

const problems = new Map<unknown, SyncProblem>([
  // From react-native-cloud-storage.
  ['ERR_NETWORK_ERROR', 'offline'],
  ['ERR_QUOTA_EXCEEDED', 'cloudFull'],
  ['ERR_AUTHENTICATION_FAILED', 'signIn'],
  ['ERR_ACCESS_TOKEN_MISSING', 'signIn'],
  // From the cloud-access module.
  ['ERR_OFFLINE', 'offline'],
  ['ERR_NOT_SET_UP', 'notSetUp'],
]);

export function problemOf(error: unknown): SyncProblem {
  if (error instanceof SyncError) return error.problem;
  // Whatever goes wrong while getting a token, the library calls a failed sign in, with the reason in `details`.
  return problems.get(codeOf(detailsOf(error))) ?? problems.get(codeOf(error)) ?? 'other';
}

const codeOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

const detailsOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'details' in error ? error.details : undefined;
