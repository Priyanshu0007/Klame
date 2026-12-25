import CloudAccess from 'cloud-access';

import { signIn } from './account';

jest.mock('cloud-access', () => ({ __esModule: true, default: { askForDrive: jest.fn() } }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const answer = (status: number, body: unknown) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(CloudAccess.askForDrive).mockResolvedValue('token');
});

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
