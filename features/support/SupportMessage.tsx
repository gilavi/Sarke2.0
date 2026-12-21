import { View, Linking } from 'react-native';
import { FileDown, CheckCheck } from 'lucide-react-native';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { useTheme } from '../../lib/theme';
import { useToast } from '../../lib/toast';
import { customerSupport } from './useSupportThread';
import type { Message } from './supportApi';

export function SupportMessage({ message: m, readSeq }: { message: Message; readSeq: number }) {
  const { theme, isDark } = useTheme(); const toast = useToast(); const own = m.sender_kind === 'customer';
  async function openFile() {
    if (!m.support_files) return;
    try { await Linking.openURL(await customerSupport.download(m.support_files)); }
    catch { toast.error('ფაილი ვერ გაიხსნა. სცადე თავიდან.'); }
  }
  return <View style={{ alignSelf: own ? 'flex-end' : 'flex-start', maxWidth: '88%', width: m.support_files ? '88%' : undefined, borderRadius: 20,
    borderBottomRightRadius: own ? 5 : 20, borderBottomLeftRadius: own ? 20 : 5,
    padding: 14, gap: 8, borderWidth: 1, borderColor: own ? (isDark ? '#454b24' : '#dfe697') : theme.colors.border,
    backgroundColor: own ? (isDark ? '#30371c' : '#eef3ae') : theme.colors.surface }}>
    {!own && <Text style={{ color: theme.colors.inkSoft, fontSize: 11, fontWeight: '700' }}>Hubble მხარდაჭერა</Text>}
    {!!m.body && <Text style={{ fontSize: 15, lineHeight: 23 }}>{m.body}</Text>}
    {m.support_files && <PressBounce accessibilityRole="button" accessibilityLabel={`ფაილის გახსნა: ${m.support_files.name}`}
      onPress={() => void openFile()} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 8 }}>
      <FileDown size={24} color={theme.colors.ink} /><View style={{ flex: 1 }}><Text style={{ fontWeight: '600', fontSize: 14 }}>{m.support_files.name}</Text>
        <Text style={{ fontSize: 11, color: theme.colors.inkSoft }}>{Math.ceil(m.support_files.size_bytes / 1024)} კბ · გახსნა</Text></View>
    </PressBounce>}
    <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
      <Text style={{ color: theme.colors.inkSoft, fontSize: 10 }}>{new Date(m.created_at).toLocaleString('ka-GE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
      {own && <CheckCheck accessibilityLabel={readSeq >= m.seq ? 'წაკითხულია' : 'გაგზავნილია'} size={15} color={readSeq >= m.seq ? '#4793b6' : theme.colors.inkFaint} />}
    </View>
  </View>;
}
