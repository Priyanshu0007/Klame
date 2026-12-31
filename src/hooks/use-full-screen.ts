import { useSegments } from 'expo-router';

/** A document and the camera get the whole screen, with their own buttons at the bottom. */
export const useFullScreen = () =>
  useSegments().some((segment) => segment === 'document' || segment === 'scan');
