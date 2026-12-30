import CloudAccess from 'cloud-access';
import { Platform } from 'react-native';

import { checkAccount, signIn } from './account';

jest.mock('cloud-access', () => ({
  __esModule: true,
  default: { askForDrive: jest.fn(), getICloudAccount: jest.fn(), isICloudAccount: jest.fn() },
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const answer = (status: number, body: unknown) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

/** Like the app's own fetch: it waits for good, unless it is told to stop. */
const untilStopped = (signal?: AbortSignal | null) =>
  new Promise<never>((_, reject) => {
    signal?.addEventListener('abort', () => reject(new Error('canceled')));
  });

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(CloudAccess.askForDrive).mockResolvedValue('token');
});

afterEach(() => jest.useRealTimers());

test('signing in on Android gives the address of the account', async () => {
  answer(200, { user: { emailAddress: 'me@example.com' } });
  expect(await signIn()).toBe('me@example.com');
});

test('closing the sign in gives no account, and asks Drive nothing', async () => {
  jest.mocked(CloudAccess.askForDrive).mockResolvedValue(null);
  const fetch = answer(200, {});
  fetch.mockClear();
  expect(await signIn()).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

test('a Google project without the Drive API is not set up', async () => {
  answer(403, { error: { code: 403, errors: [{ reason: 'accessNotConfigured' }] } });
  await expect(signIn()).rejects.toMatchObject({ problem: 'notSetUp' });
});

test('anything else Drive refuses is not explained', async () => {
  answer(500, { error: { code: 500 } });
  await expect(signIn()).rejects.toMatchObject({ problem: 'other' });
});

test.each<[string, typeof fetch]>([
  ['never answers', (_, init) => untilStopped(init?.signal)],
  [
    'stops halfway through its answer',
    async (_, init) => {
      const response = new Response('');
      const stalled = () => untilStopped(init?.signal);
      return Object.assign(response, { text: stalled, json: stalled });
    },
  ],
])('a connection that %s is no connection, and does not keep the person waiting', async (_, stalling) => {
  jest.useFakeTimers();
  // As React Native does it. Node has a clock of its own for this, which cannot be moved ahead.
  jest.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const stopper = new AbortController();
    setTimeout(() => stopper.abort(), ms);
    return stopper.signal;
  });
  jest.spyOn(globalThis, 'fetch').mockImplementation(stalling);
  const failed = jest.fn();
  void signIn().catch(failed);
  await jest.advanceTimersByTimeAsync(15_000);
  expect(failed).toHaveBeenCalledWith(expect.objectContaining({ problem: 'offline' }));
});

test('on Android the account cannot have changed', async () => {
  expect(await checkAccount('me@example.com')).toBe('same');
});

describe('on an iPhone', () => {
  const getAccount = jest.mocked(CloudAccess.getICloudAccount);
  const isAccount = jest.mocked(CloudAccess.isICloudAccount);

  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    getAccount.mockResolvedValue('mine');
    isAccount.mockImplementation(async (account) => account === 'mine');
  });
  afterEach(() => jest.restoreAllMocks());

  test('signing in takes the account of the phone', async () => {
    expect(await signIn()).toBe('mine');
  });

  test('without an iCloud account, the person has to sign in first', async () => {
    getAccount.mockResolvedValue(null);
    isAccount.mockResolvedValue(false);
    await expect(signIn()).rejects.toMatchObject({ problem: 'signIn' });
    await expect(checkAccount('mine')).rejects.toMatchObject({ problem: 'signIn' });
  });

  test('another account on the phone is noticed', async () => {
    expect(await checkAccount('mine')).toBe('same');
    expect(await checkAccount('from before')).toBe('changed');
  });
});
