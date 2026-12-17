import type { RefObject } from 'react';
import { View } from 'react-native';
import type { ProjectFile } from '../../types/models';
import type { ProjectDetailData } from './useProjectDetailData';
import type { UnifiedInspection } from './unifiedInspections';
import { InspectionsSection } from './sections/InspectionsSection';
import { IncidentsSection } from './sections/IncidentsSection';
import { BriefingsSection } from './sections/BriefingsSection';
import { ReportsSection } from './sections/ReportsSection';
import { FilesAndOrdersSection } from './sections/FilesAndOrdersSection';
import { BreathalyzerSection } from './sections/BreathalyzerSection';
import { RiskAssessmentSection } from './sections/RiskAssessmentSection';

/** Existing record management remains reachable from the company's full document list. */
export function ProjectRecordSections({ id, data, onAdd, onDelete, onUpload, onOpenFile, onDeleteFile, filesBusy, listRef }: {
  id?: string; data: ProjectDetailData; onAdd: () => void; onDelete: (item: UnifiedInspection) => void;
  onUpload: () => void; onOpenFile: (file: ProjectFile) => void; onDeleteFile: (file: ProjectFile) => void;
  filesBusy: boolean; listRef?: RefObject<View | null>;
}) {
  const { pending } = data;
  return <View style={{ paddingHorizontal: 20, gap: 16, paddingTop: 8 }}>
    <View ref={listRef} collapsable={false}><InspectionsSection id={id} allInspections={data.inspections}
      templates={data.templates} loading={pending.inspections} onAdd={onAdd} onDelete={onDelete} /></View>
    <IncidentsSection id={id} incidents={data.incidents} loading={pending.incidents} />
    <BriefingsSection id={id} briefings={data.briefings} loading={pending.briefings} />
    <ReportsSection id={id} reports={data.reports} loading={pending.reports} />
    <FilesAndOrdersSection id={id} files={data.files} orders={data.orders} filesBusy={filesBusy}
      loading={pending.files || pending.orders} onUpload={onUpload} onOpenFile={onOpenFile} onDeleteFile={onDeleteFile} />
    <BreathalyzerSection id={id} breathalyzerLogs={data.breathalyzerLogs} loading={pending.breathalyzer} />
    <RiskAssessmentSection id={id} riskAssessments={data.riskAssessments} loading={pending.riskAssessment} />
  </View>;
}
