import { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, ScrollView, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react-native';
import { ScreenHeader } from '../../components/ScreenHeader';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { Button } from '../../components/primitives/Button';
import { OfflineEmptyState } from '../../components/OfflineEmptyState';
import { HomeThemeProvider } from '../android-home/HomeThemeProvider';
import { useTheme } from '../../lib/theme';
import { useListLoadState } from '../../hooks/useListLoadState';
import { customerSupport, useSupportThread } from './useSupportThread';
import { SupportComposer } from './SupportComposer';
import { SupportMessage } from './SupportMessage';

export function SupportScreen() { return <HomeThemeProvider><SupportContent /></HomeThemeProvider>; }
function SupportContent() {
  const { theme } = useTheme(); const insets = useSafeAreaInsets(); const scroll = useRef<ScrollView>(null);
  const { query: threadQuery, userId } = useSupportThread(true); const thread = threadQuery.data;
  const focused = useRef(false); const stickBottom = useRef(true);
  const query = useInfiniteQuery({ queryKey: ['support', userId, 'messages', thread?.id], enabled: !!thread,
    initialPageParam: undefined as number | undefined, queryFn: ({ pageParam }) => customerSupport.messages(thread!.id, pageParam),
    getNextPageParam: page => page.length === 60 ? page[0].seq : undefined, refetchInterval: 10_000, gcTime: 0, retry: 1 });
  const messages = [...(query.data?.pages ?? [])].reverse().flat(); const latest = messages.at(-1)?.seq ?? 0;
  const loadState = useListLoadState(thread ? query : threadQuery, messages.length);
  const read = useCallback(() => {
    if (thread?.id && latest && focused.current && AppState.currentState === 'active')
      void customerSupport.read(thread.id, latest).catch(() => {});
  }, [thread?.id, latest]);
  useFocusEffect(useCallback(() => { focused.current = true; read(); return () => { focused.current = false; }; }, [read]));
  useEffect(() => { read(); const listener = AppState.addEventListener('change', state => { if (state === 'active') read(); }); return () => listener.remove(); }, [read]);
  return <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingBottom: insets.bottom }}>
    <Stack.Screen options={{ headerShown: false }} /><ScreenHeader title="Hubble მხარდაჭერა" />
    <View style={{ paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <MessageCircle size={18} color={theme.colors.accent} /><Text style={{ color: theme.colors.inkSoft, fontSize: 12, flex: 1 }}>მოგვწერე — საფორთის გუნდი აქ გიპასუხებს.</Text>
    </View>
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={insets.top + 100}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" onScroll={e => { const s = e.nativeEvent; stickBottom.current = s.contentSize.height - s.contentOffset.y - s.layoutMeasurement.height < 100; }} scrollEventThrottle={100}
        onContentSizeChange={() => { if (stickBottom.current) scroll.current?.scrollToEnd({ animated: true }); }} contentContainerStyle={{ flexGrow: 1, padding: 16, gap: 12 }}>
        {query.hasNextPage && <Button title="ძველი შეტყობინებები" variant="ghost" disabled={query.isFetchingNextPage} onPress={() => { stickBottom.current = false; void query.fetchNextPage(); }} />}
        {loadState === 'skeleton' && <ActivityIndicator color={theme.colors.accent} style={{ padding: 40 }} />}
        {loadState === 'offline' && <OfflineEmptyState compact />}
        {(query.isError || threadQuery.isError) && <View><Text>ჩატი ვერ ჩაიტვირთა. გადაამოწმე ინტერნეტი.</Text><Button title="ხელახლა ცდა" variant="ghost" onPress={() => { void threadQuery.refetch(); if (thread) void query.refetch(); }} /></View>}
        {loadState === 'empty' && !query.isError && !threadQuery.isError && <View style={{ padding: 26, gap: 14, marginTop: 40, alignItems: 'center' }}>
          <MessageCircle size={52} color={theme.colors.accent} /><Text style={{ fontSize: 22, fontWeight: '800' }}>რით შეგვიძლია დაგეხმაროთ?</Text>
          <Text style={{ color: theme.colors.inkSoft, textAlign: 'center' }}>მოგვწერე შეკითხვა ან გამოგვიგზავნე ფაილი. მიმოწერა აქ შეინახება.</Text></View>}
        {messages.map(m => <SupportMessage key={m.id} message={m} readSeq={thread?.staff_read_seq ?? 0} />)}
      </ScrollView>
      {thread && userId && <SupportComposer threadId={thread.id} userId={userId} />}
    </KeyboardAvoidingView>
  </View>;
}
