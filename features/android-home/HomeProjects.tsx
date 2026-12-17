import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Map, Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { ProjectAvatar } from '../../components/ProjectAvatar';
import { ProjectCardMap } from '../../components/home/ProjectCardMap';
import { ProjectPickerSheet } from '../../components/home/ProjectPickerSheet';
import { Skeleton } from '../../components/Skeleton';
import { OfflineEmptyState } from '../../components/OfflineEmptyState';
import { useListLoadState } from '../../hooks/useListLoadState';
import { useProjects, useProjectStats, useTemplates } from '../../lib/apiHooks';
import { useTheme } from '../../lib/theme';
import { a11y } from '../../lib/accessibility';
import { ProjectMapModal, useProjectMapModal } from '../project-detail/ProjectMapModal';
import type { Project } from '../../types/models';

export function HomeProjects() {
  const { theme, isDark } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const query = useProjects();
  const projects = query.data ?? [];
  const stats = useProjectStats().data;
  const templates = useTemplates().data ?? [];
  const state = useListLoadState(query, projects.length);
  const [creating, setCreating] = useState(false);
  const [mapProject, setMapProject] = useState<Project | null>(null);
  const map = useProjectMapModal(mapProject);
  const cardWidth = Math.min(width - 40, 300);
  const cardHeight = 170 + Math.max(0, fontScale - 1) * 60;
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={[styles.title, { color: theme.colors.ink }]}>{t('androidHome.companies')}</Text>
        <PressBounce onPress={() => router.push('/(tabs)/projects')} style={styles.link}
          {...a11y(t('androidHome.allCompanies'), undefined, 'button')}>
          <Text style={{ color: theme.colors.inkFaint, fontWeight: '600' }}>{t('common.all')} · {projects.length}</Text>
        </PressBounce>
      </View>
      {query.isError && !projects.length ? <Text style={[styles.message, { color: theme.colors.warn }]}>{t('home.fetchError')}</Text>
        : state === 'offline' ? <OfflineEmptyState compact />
        : state === 'skeleton' ? <View style={styles.heading}><Skeleton width={cardWidth} height={cardHeight} radius={26} /></View>
        : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
          {projects.slice(0, 8).map(project => (
            <View key={project.id} style={[styles.card, { width: cardWidth, minHeight: cardHeight, backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              {project.latitude != null && project.longitude != null && <ProjectCardMap
                projectId={project.id} latitude={project.latitude} longitude={project.longitude} width={cardWidth} height={cardHeight} stretchMask marker="pin" />}
              <PressBounce scaleTo={0.99} onPress={() => router.push(`/projects/${project.id}` as never)} style={styles.cardBody}
                {...a11y(project.company_name || project.name, undefined, 'button')}>
                <View style={styles.topRow}>
                  <View style={styles.logo}><ProjectAvatar project={project} size={48} radius={17}
                    palette={{ background: theme.colors.highlight, foreground: theme.colors.neutral[900], border: theme.colors.highlight }} /></View>
                  {stats?.[project.id] != null && <View style={[styles.count, { backgroundColor: isDark ? theme.colors.highlight : theme.colors.neutral[900] }]}>
                    <Text style={{ fontWeight: '700', fontSize: 13, color: isDark ? theme.colors.neutral[900] : theme.colors.highlight }}>
                      {t('androidHome.actsCount', { count: stats[project.id].completed })}
                    </Text>
                  </View>}
                </View>
                <Text style={[styles.name, { color: theme.colors.ink }]} numberOfLines={2}>{project.company_name || project.name}</Text>
              </PressBounce>
              <View style={styles.bottomRow}>
                <Text style={[styles.address, { color: theme.colors.inkFaint }]} numberOfLines={2}>{project.address}</Text>
                {project.latitude != null && project.longitude != null && <PressBounce
                  onPress={() => { setMapProject(project); void map.open(); }}
                  style={[styles.map, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                  {...a11y(t('androidHome.openMap', { name: project.company_name || project.name }), undefined, 'button')}>
                  <Map size={17} color={isDark ? theme.colors.highlight : theme.colors.accent} />
                  <Text style={{ color: theme.colors.ink, fontSize: 13, fontWeight: '700' }}>{t('androidHome.map')}</Text>
                </PressBounce>}
              </View>
            </View>
          ))}
          <PressBounce onPress={() => setCreating(true)} {...a11y(t('home.newProject'), undefined, 'button')}
            style={[styles.add, { width: projects.length ? 120 : cardWidth, minHeight: cardHeight, backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Plus size={28} color={theme.colors.ink} />
            <Text style={{ color: theme.colors.ink, textAlign: 'center' }}>{t('home.newProject')}</Text>
          </PressBounce>
        </ScrollView>}
      <ProjectPickerSheet visible={creating} initialView="new" action="inspection" projects={projects} templates={templates}
        onClose={() => setCreating(false)} onCreated={async () => { await query.refetch(); }}
        onProjectCreated={id => { setCreating(false); router.push(`/projects/${id}` as never); }} />
      {/* Native Modal keeps the full-screen map out of the enclosing scroll view. */}
      <HomeProjectMap state={map} />
    </View>
  );
}

function HomeProjectMap({ state }: { state: ReturnType<typeof useProjectMapModal> }) {
  return <Modal visible={state.visible} onRequestClose={state.close} animationType="fade"><ProjectMapModal state={state} /></Modal>;
}

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  heading: { paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '700', flexShrink: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  rail: { paddingHorizontal: 20, gap: 12 },
  card: { borderRadius: 26, borderWidth: 1, overflow: 'hidden', justifyContent: 'space-between' },
  cardBody: { padding: 18, paddingBottom: 4, flex: 1, justifyContent: 'space-between', gap: 18 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo: { width: 48, height: 48, borderRadius: 17, overflow: 'hidden' },
  count: { borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  name: { fontSize: 19, lineHeight: 25, fontWeight: '700' },
  bottomRow: { flexDirection: 'row', paddingHorizontal: 18, paddingBottom: 12, alignItems: 'center', gap: 6 },
  address: { fontSize: 12, flex: 1 },
  map: { flexDirection: 'row', gap: 5, alignItems: 'center', borderRadius: 22, borderWidth: 1, paddingHorizontal: 10, minHeight: 44 },
  add: { borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 16, gap: 12 },
  message: { paddingHorizontal: 20, fontSize: 14 },
});
