import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { SkeletonRow } from '../../components/Skeleton';
import { useTheme } from '../../lib/theme';
import { formatShortDateTime } from '../../lib/formatDate';
import { HOME_ACTIONS } from '../android-home/homeActions';
import { OfflineEmptyState } from '../../components/OfflineEmptyState';
import { companyDocuments } from './buildCompanyDocuments';
import type { ProjectDetailData } from './useProjectDetailData';

export function CompanyDocuments({ data, projectId, expanded, onToggle }: {
  data: ProjectDetailData; projectId: string; expanded: boolean; onToggle: () => void;
}) {
  const { theme, isDark } = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const rows = companyDocuments(data, projectId, t).slice(0, 2);
  return <View style={{ paddingHorizontal: 20 }}>
    <View style={styles.heading}><Text style={[styles.title, { color: theme.colors.ink }]}>კომპანიის დოკუმენტაცია</Text>
      <PressBounce onPress={onToggle} accessibilityRole="button" accessibilityLabel={expanded ? 'დოკუმენტების შეკეცვა' : 'ყველა დოკუმენტის ნახვა'} style={styles.link}>
        <Text style={{ color: isDark ? '#E6F25A' : theme.colors.inkSoft, fontSize: 12, fontWeight: '600' }}>{expanded ? 'შეკეცვა' : 'ყველას ნახვა'}</Text></PressBounce></View>
    {!expanded && <View style={[styles.panel, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      {!rows.length && <View style={{ paddingVertical: 12 }}>{data.documentsState === 'skeleton' ? <SkeletonRow /> : data.documentsState === 'offline' ? <OfflineEmptyState compact /> :
        <Text style={{ color: theme.colors.inkSoft, lineHeight: 22 }}>{data.documentsError ? 'დოკუმენტები ვერ ჩაიტვირთა. სცადე გვერდის განახლება.' : 'დასრულებული დოკუმენტები ჯერ არ არის'}</Text>}</View>}
      {rows.map((item, index) => <PressBounce key={item.key} onPress={() => router.push(item.href as never)} accessibilityRole="button" accessibilityLabel={item.title}
        style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: theme.colors.border }]}>
        <Image source={HOME_ACTIONS.find(a => a.key === item.kind)!.image} style={{ width: 42, height: 42, borderRadius: 13 }} contentFit="contain" />
        <View style={{ flex: 1, gap: 4 }}><Text style={{ color: theme.colors.ink, fontSize: 15, lineHeight: 24, fontWeight: '600' }}>{item.title}</Text>
          <Text style={{ color: theme.colors.inkSoft, fontSize: 12, lineHeight: 20 }}>{formatShortDateTime(item.date)}</Text></View>
        <ChevronRight size={18} color={theme.colors.inkSoft} />
      </PressBounce>)}
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '700', flex: 1, lineHeight: 27 },
  link: { minHeight: 44, justifyContent: 'center' },
  panel: { borderWidth: 1, borderRadius: 26, paddingHorizontal: 16, paddingVertical: 4 },
  row: { paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
