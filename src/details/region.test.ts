import { regionOf } from './region';

test.each([
  ['en-US', 'America/New_York', true, 'no'],
  ['en-GB', 'Europe/London', false, 'no'],
  ['en-IN', 'Asia/Kolkata', false, 'maybe'],
  // Many phones in India are set to English (United States), and older systems call the city Calcutta.
  ['en-US', 'Asia/Calcutta', false, 'maybe'],
  ['en-IN', 'Asia/Dubai', false, 'maybe'],
])('a phone in %s at the time of %s', (locale, timeZone, monthFirst, rupees) => {
  expect(regionOf(locale, timeZone)).toEqual({ monthFirst, rupees });
});
