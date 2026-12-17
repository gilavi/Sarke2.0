import { useCallback, useState, type PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { StartupIntro } from './StartupIntro';

/** One intro per root mount; session, fonts and navigation load underneath it. */
export default function StartupGate({ children }: PropsWithChildren) {
  const [visible, setVisible] = useState(true);
  const finish = useCallback(() => setVisible(false), []);
  return (
    <View style={styles.root}>
      <View style={styles.root} pointerEvents={visible ? 'none' : 'auto'}
        accessibilityElementsHidden={visible}
        importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {visible && <StartupIntro onDone={finish} />}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
