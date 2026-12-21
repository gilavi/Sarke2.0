import { View } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { IconButton } from '../../components/primitives/IconButton';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { useSupportThread } from './useSupportThread';
import { useTheme } from '../../lib/theme';

export function SupportButton() {
  const router = useRouter(); const { query } = useSupportThread(); const thread = query.data;
  const { isDark } = useTheme();
  const unread = !!thread && thread.last_sender_kind === 'staff' && thread.last_seq > thread.customer_read_seq;
  return <View><IconButton icon={MessageCircle} size="lg" a11yLabel={unread ? 'საფორთის ჩატი — ახალი შეტყობინება' : 'საფორთის ჩატი'}
    style={{ backgroundColor: isDark ? '#3E4520' : '#E6F25A', borderWidth: 1, borderColor: '#E6F25A' }} onPress={() => router.push('/support' as never)} />
    {unread && <View pointerEvents="none" style={{ position: 'absolute', top: -3, right: -3, borderRadius: 10, minWidth: 17, height: 17, alignItems: 'center', backgroundColor: '#E2622F' }}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>•</Text></View>}
  </View>;
}
