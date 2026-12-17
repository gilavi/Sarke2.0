import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { useCalendarEvents } from '../../lib/apiHooks';
import { useTheme } from '../../lib/theme';
import { HOME_ACTIONS } from '../android-home/homeActions';

export function CompanyReminders({ projectId }: { projectId: string }) {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const events = useCalendarEvents().filter(e => e.projectId === projectId && !e.isPast)
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const overdue = events.filter(e => e.status === 'overdue').length;
  const open = () => router.push(`/(tabs)/calendar?projectId=${projectId}` as never);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  // Only real scheduled records appear; the reference's sample deadlines are not data.
  if (!events.length) return null;
  return <View style={[styles.panel, { backgroundColor: isDark ? '#212419' : '#17181A', borderColor: isDark ? '#373B25' : '#17181A' }]}>
    <View style={styles.heading}><Text style={styles.title}>შეხსენებები</Text>
      {overdue > 0 && <View style={styles.badge}><Text style={{ color: '#FFF', fontWeight: '700' }}>{overdue}</Text></View>}
      <PressBounce onPress={open} accessibilityRole="button" accessibilityLabel="ყველა შეხსენება" style={styles.all}><Text style={styles.link}>ყველა</Text></PressBounce></View>
    {events.slice(0, 4).map((event, index) => {
      const date = new Date(event.date); date.setHours(0, 0, 0, 0);
      const days = Math.round((date.getTime() - today.getTime()) / 86400000);
      const color = days < 0 ? '#FF7B67' : days <= 14 ? '#F5BD52' : '#A1A39B';
      const label = days < 0 ? `ვადა ${Math.abs(days)} დღით გადაცილებულია` : days === 0 ? 'ვადა დღეს' : `შემდეგი ${days} დღეში`;
      const action = HOME_ACTIONS.find(a => a.key === (event.type === 'briefing' ? 'toolbox' : 'checklist'))!;
      return <PressBounce key={event.id} onPress={open} accessibilityRole="button" accessibilityLabel={`${event.title}, ${label}`}
        style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: isDark ? '#373B25' : '#303133' }]}>
        <Image source={action.image} style={styles.image} contentFit="contain" />
        <View style={{ flex: 1, gap: 4 }}><Text style={{ color: '#FAFAF7', fontSize: 16, lineHeight: 25, fontWeight: '600' }}>{event.title}</Text>
          <Text style={{ color, fontSize: 12, lineHeight: 20, fontWeight: '700' }}>● {label}</Text></View>
        <ChevronRight size={18} color="#969A91" />
      </PressBounce>;
    })}
  </View>;
}
const styles = StyleSheet.create({
  panel: { marginHorizontal: 20, padding: 16, borderRadius: 28, borderWidth: 1 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  title: { fontSize: 20, color: '#FAFAF7', fontWeight: '700', flexShrink: 1 },
  badge: { backgroundColor: '#FF5B45', minWidth: 24, height: 24, paddingHorizontal: 5, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  all: { marginLeft: 'auto', minHeight: 44, justifyContent: 'center' },
  link: { color: '#E6F25A', fontSize: 14, fontWeight: '600' },
  row: { paddingVertical: 13, flexDirection: 'row', gap: 12, alignItems: 'center' },
  image: { width: 42, height: 42, borderRadius: 13 },
});
