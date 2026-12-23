import { useIsFocused } from 'expo-router';
import { createContext, use, type ReactNode } from 'react';
import { SharedTransitionBoundary } from 'react-native-reanimated';

const TabContext = createContext('');

export const TabProvider = TabContext.Provider;

/** The route group of the tab this screen belongs to, such as `(home)`. */
export const useTab = () => use(TabContext);

/**
 * Names a view that moves between two screens. The tab is part of the name, so a document open in
 * one tab never animates to the same document in another.
 */
export function useSharedTag(
  kind:
    | 'folder-front'
    | 'folder-name'
    | 'folder-detail'
    | 'folder-panel'
    | 'doc-page'
    | 'scan-page'
    | 'tab-bar',
  id: string
) {
  return `${kind}-${useTab()}-${id}`;
}

export function SharedScreen({ children }: { children: ReactNode }) {
  return (
    <SharedTransitionBoundary isActive={useIsFocused()}>{children}</SharedTransitionBoundary>
  );
}
