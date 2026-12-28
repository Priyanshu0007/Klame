import { problemOf } from './problem-of';
import { SyncError } from './sync-once';

test.each([
  ['ERR_NETWORK_ERROR', 'offline'],
  ['ERR_OFFLINE', 'offline'],
  ['ERR_QUOTA_EXCEEDED', 'cloudFull'],
  ['ERR_AUTHENTICATION_FAILED', 'signIn'],
  ['ERR_ACCESS_TOKEN_MISSING', 'signIn'],
  ['ERR_NOT_SET_UP', 'notSetUp'],
  ['ERR_READ_ERROR', 'other'],
  ['constructor', 'other'],
])('%s means %s', (code, problem) => {
  expect(problemOf(Object.assign(new Error('x'), { code }))).toBe(problem);
});

test.each([
  ['ERR_NOT_SET_UP', 'notSetUp'],
  ['ERR_OFFLINE', 'offline'],
  ['ERR_GOOGLE', 'signIn'],
])('a token that could not be had because of %s means %s', (code, problem) => {
  // react-native-cloud-storage calls every one of them a failed sign in, and keeps the reason.
  const details = Object.assign(new Error('x'), { code });
  const error = Object.assign(new Error('x'), { code: 'ERR_AUTHENTICATION_FAILED', details });
  expect(problemOf(error)).toBe(problem);
});

test('a problem that is known already stays what it is', () => {
  expect(problemOf(new SyncError('phoneFull'))).toBe('phoneFull');
});

test.each([[new Error('x')], ['x'], [undefined]])('%p is not known', (error) => {
  expect(problemOf(error)).toBe('other');
});
