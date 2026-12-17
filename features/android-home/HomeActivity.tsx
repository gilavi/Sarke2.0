import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { Skeleton } from '../../components/Skeleton';
import { OfflineEmptyState } from '../../components/OfflineEmptyState';
import { useRecentInspections, useRecentReports, useRecentOrders, useRecentIncidents, useRecentBriefings, useTemplates } from '../../lib/apiHooks';
import { listsLoadState, listLoadState } from '../../hooks/useListLoadState';
import { useTheme } from '../../lib/theme';
import { formatShortDateTime } from '../../lib/formatDate';
import { a11y } from '../../lib/accessibility';
import { ReportCardRail, RECENT_COMPLETED_LIMIT, historyHref } from '../records';
import { recentActivity } from './recentActivity';
import { HOME_ACTIONS } from './homeActions';

const queryOptions = { status: 'completed' as const, limit: RECENT_COMPLETED_LIMIT };

export function HomeActivity() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const inspections = useRecentInspections(queryOptions);
  const reports = useRecentReports(queryOptions);
  const orders = useRecentOrders(queryOptions);
  const incidents = useRecentIncidents(queryOptions);
  const briefings = useRecentBriefings(queryOptions);
  const templates = useTemplates().data ?? [];
  const queries = [inspections, reports, orders, incidents, briefings];
  const items = recentActivity({ inspections: inspections.data ?? [], reports: reports.data ?? [], orders: orders.data ?? [],
    incidents: incidents.data ?? [], briefings: briefings.data ?? [], templates }, t);
  const state = listsLoadState(queries, items.length);
  const activityError = queries.some(query => query.isError);
  const reportsState = listLoadState(reports, reports.data?.length ?? 0);
  const activityInk = theme.colors.white;
  return (
    <View style={styles.sections}>
      <View style={[styles.section, { backgroundColor: isDark ? '#000000' : theme.colors.neutral[900], borderColor: theme.colors.border }]}>
        <View style={styles.heading}>
          <Text style={[styles.title, { color: activityInk }]}>{t('androidHome.recentActivity')}</Text>
          <PressBounce onPress={() => router.push('/history' as never)} style={styles.viewAll}
            {...a11y(t('records.viewAll'), undefined, 'button')}>
            <Text style={{ color: theme.colors.highlight, fontSize: 13, fontWeight: '700' }}>{t('records.viewAll')}</Text>
          </PressBounce>
        </View>
        {activityError && <Text style={{ color: theme.colors.highlight }}>{t('home.fetchError')}</Text>}
        {activityError && !items.length ? null : state === 'skeleton' ? <Skeleton width="100%" height={76} radius={20} />
          : state === 'offline' ? <OfflineEmptyState compact />
          : items.length === 0 ? <Text style={styles.empty}>{t('androidHome.noActivity')}</Text>
          : items.map(item => (
            <PressBounce key={item.id} scaleTo={0.98} onPress={() => router.push(item.href as never)}
              {...a11y(`${item.title}, ${formatShortDateTime(item.date)}`, undefined, 'button')}
              style={[styles.row, { backgroundColor: isDark ? theme.colors.surface : '#242527' }]}>
              <Image source={HOME_ACTIONS.find(action => action.key === item.kind)!.image} contentFit="contain" style={styles.image} accessible={false} />
              <View style={{ flex: 1, gap: 6 }}>
                <Text numberOfLines={2} style={[styles.rowTitle, { color: activityInk }]}>{item.title}</Text>
                <Text style={styles.date}>{formatShortDateTime(item.date)}</Text>
              </View>
              <ChevronRight size={20} color={theme.colors.neutral[400]} />
            </PressBounce>
          ))}
      </View>
      <View style={[styles.section, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <View style={styles.heading}>
          <Text style={[styles.title, { color: theme.colors.ink, fontSize: 17 }]}>{t('androidHome.recentReports')}</Text>
          <PressBounce onPress={() => router.push(historyHref('reports') as never)} style={styles.viewAll}
            {...a11y(t('records.viewAllReportsA11y'), undefined, 'button')}>
            <Text style={{ color: theme.colors.inkFaint, fontSize: 12, fontWeight: '600' }}>{t('records.viewAll')}</Text>
          </PressBounce>
        </View>
        {reports.isError ? <Text style={{ color: theme.colors.warn }}>{t('home.fetchError')}</Text> : null}
        {reports.isError && !reports.data?.length ? null : reportsState === 'offline' ? <OfflineEmptyState compact /> : <ReportCardRail
          reports={reports.data ?? []} loading={reportsState === 'skeleton'} emptyText={t('records.emptyReports')}
          onPressReport={report => router.push(`/reports/${report.id}` as never)}
          onViewAll={() => router.push(historyHref('reports') as never)} bleed={16} gutter={16} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { marginHorizontal: 20, marginTop: 28, gap: 28 },
  section: { borderRadius: 26, borderWidth: 1, padding: 16, gap: 8, overflow: 'hidden' },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  title: { fontSize: 18, fontWeight: '700', flex: 1, lineHeight: 26 },
  viewAll: { minHeight: 44, justifyContent: 'center', maxWidth: '40%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, minHeight: 78 },
  image: { width: 48, height: 48, borderRadius: 14 },
  rowTitle: { fontSize: 16, fontWeight: '600', lineHeight: 23 },
  date: { fontSize: 12, color: '#C2BEB6' },
  empty: { color: '#C2BEB6', paddingVertical: 16, fontSize: 14 },
});
