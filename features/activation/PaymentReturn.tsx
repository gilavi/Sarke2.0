import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { useActivation } from './ActivationProvider';

export function PaymentReturn() {
  const { order } = useLocalSearchParams<{ order?: string }>();
  const router = useRouter();
  const { refresh, fail } = useActivation();
  const current = useRef({ refresh, fail });
  current.current = { refresh, fail };
  useEffect(() => {
    let stopped = false;
    async function verify() {
      let confirmed = false;
      try {
        if (order && /^[\da-f-]{36}$/i.test(order)) {
          for (let attempt = 0; attempt < 10 && !stopped; attempt++) {
            const { data } = await supabase.functions.invoke('activation-status', { body: { order } });
            if (data?.status === 'success') { confirmed = true; break; }
            if (data?.status === 'failed' || data?.status === 'refunded') break;
            await new Promise(resolve => setTimeout(resolve, 3000));
          }
        }
        await current.current.refresh();
      } finally {
        if (!stopped) {
          router.replace('/(tabs)/home');
          if (!confirmed) current.current.fail();
        }
      }
    }
    void verify().catch(() => {});
    return () => { stopped = true; };
  }, [order, router]);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
    <ActivityIndicator /><Text>პროფილის აქტივაცია მოწმდება…</Text>
  </View>;
}
