import { useEffect, useRef } from 'react';
import { Animated, BackHandler, Easing } from 'react-native';

export const INTRO_DURATION_MS = 2600;
export const INTRO_FAILSAFE_MS = 3500;

/** Native-driven, finite launch timeline; timeout/back can always dismiss it. */
export function useIntroAnimation(reduceMotion: boolean, onDone: () => void) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true;
    const finish = () => { if (active) { active = false; onDone(); } };
    progress.setValue(reduceMotion ? 1 : 0);
    const timeout = setTimeout(finish, reduceMotion ? 250 : INTRO_FAILSAFE_MS);
    const animation = reduceMotion ? null : Animated.timing(progress, {
      toValue: 1, duration: INTRO_DURATION_MS, easing: Easing.linear, useNativeDriver: true,
    });
    animation?.start(({ finished }) => { if (finished) finish(); });
    const back = BackHandler.addEventListener('hardwareBackPress', () => { finish(); return true; });
    return () => {
      active = false;
      clearTimeout(timeout);
      animation?.stop();
      back.remove();
    };
  }, [progress, reduceMotion, onDone]);
  return progress;
}
