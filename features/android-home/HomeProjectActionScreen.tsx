import { useState } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlowHeader } from '../../components/FlowHeader';
import { ProjectPickerStep } from '../../components/inspection-steps/ProjectPickerStep';
import { ProjectPickerSheet } from '../../components/home/ProjectPickerSheet';
import { Button } from '../../components/ui';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { useProjects, useTemplates } from '../../lib/apiHooks';
import { useTheme } from '../../lib/theme';
import { useCreateRiskAssessment } from '../risk-assessment/useCreateRiskAssessment';
import type { Project } from '../../types/models';

/** Resolve the project explicitly before creating a risk/PPE draft or opening orders. */
export function HomeProjectActionScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const valid = kind === 'risk' || kind === 'ppe' || kind === 'docs';
  const { theme } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { create, creating } = useCreateRiskAssessment();
  const [selected, setSelected] = useState<Project | null>(null);
  const [adding, setAdding] = useState(false);
  const projects = useProjects().data ?? [];
  const templates = useTemplates().data ?? [];
  const title = t(`androidHome.${valid ? kind : 'companies'}`);
  const proceed = async () => {
    if (!selected || !valid || creating) return;
    if (kind === 'docs') {
      router.replace(`/orders/new?projectId=${selected.id}` as never);
      return;
    }
    const id = await create(selected.id, kind === 'ppe' ? 'ppe_determination' : 'risk_assessment');
    if (id) router.replace(`/projects/${selected.id}/risk-assessment/${id}` as never);
  };
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <FlowHeader flowTitle={title} leading="back" trailing="none" onBack={() => router.back()} backDisabled={creating} />
      <View style={{ paddingHorizontal: 20, flex: 1, gap: 16 }}>
        <Text style={{ color: theme.colors.ink, fontSize: 18, fontWeight: '600', marginTop: 16 }}>{t('flowProjectPicker.chooseProject')}</Text>
        <Button title={t('home.newProject')} variant="secondary" onPress={() => setAdding(true)} disabled={creating} />
        <ProjectPickerStep selectedId={selected?.id ?? null} onSelect={project => { if (!creating) setSelected(project); }} />
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <Button title={t('flowProjectPicker.continueButton')} onPress={() => void proceed()}
            disabled={!selected || !valid || creating} loading={creating} />
        </View>
      </View>
      <ProjectPickerSheet visible={adding} initialView="new" action="inspection" projects={projects} templates={templates}
        onClose={() => setAdding(false)} onCreated={async () => {}}
        onProjectCreated={id => { setAdding(false); setSelected({ id } as Project); }} />
    </View>
  );
}
