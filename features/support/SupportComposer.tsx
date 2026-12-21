import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Paperclip, Send, X } from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
import { useQueryClient } from '@tanstack/react-query';
import { IconButton } from '../../components/primitives/IconButton';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { useTheme } from '../../lib/theme';
import { useToast } from '../../lib/toast';
import { storageApi } from '../../lib/services';
import { customerSupport } from './useSupportThread';
import { fileMime, SUPPORT_BUCKET, type SupportFile } from './supportApi';

export function SupportComposer({ threadId, userId }: { threadId: string; userId: string }) {
  const { theme, isDark } = useTheme(); const toast = useToast(); const qc = useQueryClient();
  const [text, setText] = useState(''); const [file, setFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [busy, setBusy] = useState(false); const [retry, setRetry] = useState(false);
  const sending = useRef(false); const pending = useRef<{ id: string; file: SupportFile | null; uploaded: boolean } | null>(null);
  async function pick() {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (r.canceled) return; const next = r.assets[0]; fileMime(next.name, next.size ?? 0); setFile(next);
    } catch { toast.error('აირჩიე ფოტო, PDF, TXT, MP4, DOCX ან XLSX — მაქსიმუმ 10 მბ.'); }
  }
  async function send() {
    if (sending.current || (!text.trim() && !file)) return;
    sending.current = true; setBusy(true);
    try {
      const p = pending.current ?? { id: Crypto.randomUUID(), file: null, uploaded: false }; pending.current = p;
      if (file && !p.file) p.file = await customerSupport.prepare(threadId, file.name, file.size ?? 0);
      if (file && p.file && !p.uploaded) {
        await storageApi.uploadFromUri(SUPPORT_BUCKET, `${threadId}/${p.file.id}`, file.uri, p.file.mime); p.uploaded = true;
      }
      await customerSupport.send(threadId, p.id, text, p.file?.id ?? null);
      pending.current = null; setText(''); setFile(null); setRetry(false);
      await qc.invalidateQueries({ queryKey: ['support', userId] });
    } catch { setRetry(true); toast.error('გაგზავნა ვერ დადასტურდა. დააჭირე ხელახლა — დუბლიკატი არ შეიქმნება.'); }
    finally { sending.current = false; setBusy(false); }
  }
  const locked = busy || retry;
  return <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }}>
    {file && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Paperclip size={16} color={theme.colors.ink} />
      <Text style={{ flex: 1, fontSize: 12 }}>{file.name}</Text><IconButton icon={X} disabled={locked} a11yLabel="ფაილის მოხსნა" onPress={() => setFile(null)} /></View>}
    {retry && <Text style={{ fontSize: 12, color: theme.colors.accent }}>ხელახლა გასაგზავნად დააჭირე ისარს.</Text>}
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
      <IconButton icon={Paperclip} size="lg" disabled={locked} a11yLabel="ფაილის მიმაგრება" onPress={() => void pick()} />
      <TextInput accessibilityLabel="შეტყობინება" placeholder="მოგვწერე…" placeholderTextColor={theme.colors.inkFaint} multiline maxLength={6000}
        value={text} editable={!locked} onChangeText={setText} style={{ flex: 1, minHeight: 44, maxHeight: 130, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: theme.colors.ink, backgroundColor: theme.colors.background }} />
      <IconButton icon={Send} size="lg" disabled={busy || (!text.trim() && !file)} a11yLabel={busy ? 'იგზავნება' : retry ? 'ხელახლა გაგზავნა' : 'გაგზავნა'}
        style={{ backgroundColor: isDark ? '#3E4520' : '#E6F25A' }} onPress={() => void send()} />
    </View><Text style={{ fontSize: 10, color: theme.colors.inkFaint, paddingLeft: 52 }}>ფაილი მაქსიმუმ 10 მბ</Text>
  </View>;
}
