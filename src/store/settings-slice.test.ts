import {
  autoCaptureSet,
  autoSyncSet,
  defaultSettings,
  defaultSortSet,
  settingsReducer,
  themeSet,
} from './settings-slice';

test.each([
  { action: themeSet('dark'), changed: { theme: 'dark' } },
  { action: defaultSortSet('name'), changed: { defaultSort: 'name' } },
  { action: autoCaptureSet(false), changed: { autoCapture: false } },
  { action: autoSyncSet(false), changed: { autoSync: false } },
])('$action.type changes its own setting and no other', ({ action, changed }) => {
  expect(settingsReducer(defaultSettings, action)).toEqual({ ...defaultSettings, ...changed });
});
