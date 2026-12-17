import { useState, type ReactNode } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { RefreshControl } from '../../components/primitives/RefreshControl';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { useTheme } from '../../lib/theme';
import { ReportCardRail } from '../records/ReportCardRail';
import { CompanyHero } from './CompanyHero';
import { CompanyActions } from './CompanyActions';
import { CompanyReminders } from './CompanyReminders';
import { CompanyDocuments } from './CompanyDocuments';
import { ProjectMapModal, type useProjectMapModal } from './ProjectMapModal';
import { LoadingSkeletonScreen } from './LoadingSkeletonScreen';
import { OfflineEmptyState } from '../../components/OfflineEmptyState';
import type { ProjectDetailData } from './useProjectDetailData';

export function AndroidCompanyDetail({ data, onEdit, onLogo, records, editSheet, mapState }: {
  data: ProjectDetailData; onEdit: () => void; onLogo: () => void;
  records: ReactNode; editSheet: ReactNode; mapState: ReturnType<typeof useProjectMapModal>;
}) {
  const { theme, isDark } = useTheme(); const router = useRouter(); const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const refresh = async () => { await data.refresh(); };
  if (!data.project) {
    if (data.projectState === 'skeleton') return <LoadingSkeletonScreen />;
    return <View style={{ flex: 1, padding: 24, paddingTop: insets.top + 24, backgroundColor: theme.colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      {data.projectState === 'offline' ? <OfflineEmptyState compact /> : <Text style={{ color: theme.colors.ink }}>კომპანია ვერ ჩაიტვირთა</Text>}
      <PressBounce onPress={() => void refresh()} accessibilityRole="button" style={{ paddingVertical: 18 }}><Text style={{ color: theme.colors.ink }}>ხელახლა ცდა</Text></PressBounce>
      <PressBounce onPress={() => router.back()} accessibilityRole="button"><Text style={{ color: theme.colors.ink }}>უკან</Text></PressBounce>
    </View>;
  }
  const project = data.project;
  const reports = data.reports.filter(r => r.status === 'completed').sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const allReports = () => router.push(`/projects/${project.id}/reports` as never);
  return <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: theme.colors.background }}>
    <Stack.Screen options={{ headerShown: false }} />
    <ScrollView contentContainerStyle={{ paddingBottom: 28 }} showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl onRefresh={refresh} tintColor={theme.colors.inkSoft} />}>
      <CompanyHero project={project} onEdit={onEdit} onLogo={onLogo} onMap={() => void mapState.open()} />
      <CompanyActions projectId={project.id} />
      <View style={{ gap: 26, marginTop: 26 }}>
        <CompanyReminders projectId={project.id} />
        <CompanyDocuments data={data} projectId={project.id} expanded={expanded} onToggle={() => setExpanded(v => !v)} />
        {expanded && records}
        <View style={{ marginHorizontal: 20, padding: 16, borderRadius: 28, borderWidth: 1, borderColor: isDark ? '#373B25' : '#E2E7B8', backgroundColor: isDark ? '#212419' : '#F5F8D8' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ color: theme.colors.ink, fontSize: 20, fontWeight: '700', flex: 1 }}>ბოლო რეპორტი</Text>
            <PressBounce onPress={allReports} accessibilityRole="button" accessibilityLabel="ყველა რეპორტის ნახვა" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: isDark ? '#E6F25A' : '#626C20', fontSize: 12, fontWeight: '600' }}>ყველას ნახვა</Text></PressBounce>
          </View>
          {data.reportsState === 'offline' ? <OfflineEmptyState compact /> : <ReportCardRail reports={reports} onPressReport={r => router.push(`/reports/${r.id}` as never)} onViewAll={allReports}
            loading={data.reportsState === 'skeleton'} emptyText={data.reportsError ? 'რეპორტები ვერ ჩაიტვირთა' : 'დასრულებული რეპორტები ჯერ არ არის'} bleed={0} gutter={0} />}
        </View>
      </View>
    </ScrollView>
    {editSheet}
    <Modal visible={mapState.visible} animationType="slide" onRequestClose={mapState.close}>
      <ProjectMapModal state={mapState} initialDelta={0.008} />
    </Modal>
  </View>;
}
