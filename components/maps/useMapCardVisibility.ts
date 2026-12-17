import { useEffect, useRef, useState } from 'react';
import { AppState, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

/** Avoid network requests for offscreen carousel cards and unfocused routes. */
export function useMapCardVisibility() {
  const ref = useRef<View>(null);
  const focused = useIsFocused();
  const { width, height } = useWindowDimensions();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let mounted = true;
    const check = () => {
      if (!focused || AppState.currentState !== 'active') { setVisible(false); return; }
      ref.current?.measureInWindow((x, y, w, h) => {
        if (mounted) setVisible(w > 0 && h > 0 && x < width && x + w > 0 && y < height && y + h > 0);
      });
    };
    check();
    const timer = setInterval(check, 500);
    const subscription = AppState.addEventListener('change', check);
    return () => { mounted = false; clearInterval(timer); subscription.remove(); };
  }, [focused, width, height]);
  return { ref, visible: visible && focused };
}
