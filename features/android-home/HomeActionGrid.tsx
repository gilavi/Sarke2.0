import { useCallback } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { useTheme } from '../../lib/theme';
import { a11y, useAccessibilitySettings } from '../../lib/accessibility';
import { HOME_ACTIONS } from './homeActions';

function ActionTile({ action, index, width, reduceMotion }: {
  action: typeof HOME_ACTIONS[number]; index: number; width: number; reduceMotion: boolean;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  // Longest Georgian word advances in Noto 600, in em; leave room for borders.
  const labelSize = action.key === 'toolbox' ? Math.min(11, (width - 12) / 8.46)
    : action.key === 'docs' ? Math.min(11, (width - 12) / 8.84) : 11;
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const pop = useSharedValue(reduceMotion ? 1 : 0);
  useFocusEffect(useCallback(() => {
    cancelAnimation(pop);
    cancelAnimation(opacity);
    if (reduceMotion) {
      pop.value = 1;
      opacity.value = 1;
    } else {
      pop.value = 0;
      opacity.value = 0;
      opacity.value = withDelay(index * 500, withTiming(1, { duration: 180 }));
      pop.value = withDelay(index * 500, withSpring(1, { damping: 12, stiffness: 160, mass: 0.8 }));
    }
    return () => {
      cancelAnimation(pop);
      cancelAnimation(opacity);
      pop.value = 1;
      opacity.value = 1;
    };
  }, [index, reduceMotion, opacity, pop]));
  const entranceStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: (1 - pop.value) * 24 }, { scale: 0.78 + pop.value * 0.22 }],
  }));
  return (
    <View style={{ width }}>
      <PressBounce scaleTo={0.96} hapticOnPress="light"
        onPress={() => router.push(action.href as never)}
        {...a11y(t(action.label), undefined, 'button')}
        style={[styles.tile, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Animated.View testID={`home-icon-${action.key}`} style={entranceStyle}>
          <Image source={action.image} style={styles.icon} contentFit="contain" accessible={false} />
        </Animated.View>
        <View style={styles.words} accessible={false}>
          {t(action.label).replace(/\s+\//g, '\u00a0/').split(/ +/).map((word, i) => (
            <Text key={`${i}-${word}`} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
              android_hyphenationFrequency="none" textBreakStrategy="simple"
              style={[styles.label, { color: theme.colors.ink, fontSize: labelSize }]}>{word}</Text>
          ))}
        </View>
      </PressBounce>
    </View>
  );
}

export function HomeActionGrid() {
  const { width, fontScale } = useWindowDimensions();
  const { reduceMotion, screenReaderEnabled } = useAccessibilitySettings();
  const columns = fontScale > 1.35 ? 2 : fontScale > 1.1 || width < 380 ? 3 : 4;
  const tileWidth = (Math.min(width, 640) - 24 - (columns - 1) * 6) / columns;
  return (
    <View style={styles.grid}>
      {HOME_ACTIONS.map((action, index) => (
        <ActionTile key={action.key} action={action} index={index}
          width={columns === 4 && index >= 4 ? tileWidth * 1.16 : tileWidth}
          reduceMotion={reduceMotion || screenReaderEnabled} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 12, marginTop: 24, maxWidth: 640, alignSelf: 'center', width: '100%' },
  tile: { flex: 1, minHeight: 112, borderWidth: 1, borderRadius: 20, alignItems: 'center', paddingHorizontal: 4, paddingVertical: 11, gap: 7 },
  icon: { width: 46, height: 46, borderRadius: 14 },
  words: { width: '100%', alignItems: 'center' },
  label: { width: '100%', fontSize: 11, lineHeight: 16, fontWeight: '600', textAlign: 'center' },
});
