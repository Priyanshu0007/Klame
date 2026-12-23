import type { Ref } from 'react';
import { ScrollView, type ScrollViewInstance, type ScrollViewProps } from 'react-native';
import { ScrollViewMarker } from 'react-native-screens/experimental';

const noEdges = { top: 'hidden', bottom: 'hidden', left: 'hidden', right: 'hidden' } as const;

/**
 * For a list that is not the first view on its screen, where the stack's `scrollEdgeEffects` do not
 * reach it. Without this, iOS draws a solid strip behind the tab bar when Reduce Transparency is on.
 */
export function EdgeToEdgeScroll({
  ref,
  ...props
}: ScrollViewProps & { ref?: Ref<ScrollViewInstance> }) {
  return (
    <ScrollViewMarker scrollEdgeEffects={noEdges} style={{ flex: 1 }}>
      <ScrollView ref={ref} {...props} />
    </ScrollViewMarker>
  );
}
