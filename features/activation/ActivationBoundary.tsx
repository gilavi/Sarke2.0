import { useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { useActivation } from './ActivationProvider';
import { ACTIVATION_TITLE } from './policy';

/** Suppress Home actions while preserving the parent ScrollView's gestures. */
export function ActivationBoundary({ children }: { children: ReactNode }) {
  const { locked, prompt } = useActivation();
  const touch = useRef({ x: 0, y: 0, moved: false });
  if (!locked) return <>{children}</>;
  return <View accessible accessibilityRole="button" accessibilityLabel={ACTIVATION_TITLE} onAccessibilityTap={prompt}
    onTouchStart={event => { touch.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, moved: false }; }}
    onTouchMove={event => {
      if (Math.abs(event.nativeEvent.pageX - touch.current.x) + Math.abs(event.nativeEvent.pageY - touch.current.y) > 12) touch.current.moved = true;
    }}
    onTouchCancel={() => { touch.current.moved = true; }}
    onTouchEnd={() => { if (!touch.current.moved) prompt(); }}>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{children}</View>
  </View>;
}
