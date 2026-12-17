import { useEffect, type ReactNode } from 'react';
import { Platform, View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useActivation } from './ActivationProvider';
import { allowedWithoutPackage } from './policy';

/** Wrap navigator screens so protected children never mount without a package. */
export function ActivationRoute({ name, children }: { name: string; children: ReactNode }) {
  const { locked, loading, prompt } = useActivation();
  const router = useRouter();
  const blocked = Platform.OS === 'android' && locked && !allowedWithoutPackage(name);
  useEffect(() => {
    if (blocked && !loading) { router.replace('/(tabs)/home'); prompt(); }
  }, [blocked, loading, prompt, router]);
  if (blocked) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>;
  return children;
}
