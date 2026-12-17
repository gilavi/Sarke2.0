import type { ProjectDetailData } from './useProjectDetailData';
import { inspectionDisplayName } from '../../lib/shared/documentName';
import { routeForInspection } from '../../lib/inspectionRouting';
import { briefingTopicsLabel } from '../records/topics';
import type { HOME_ACTIONS } from '../android-home/homeActions';

export interface CompanyDocument {
  key: string; title: string; date: string; href: string;
  kind: typeof HOME_ACTIONS[number]['key'];
}
export function companyDocuments(data: Pick<ProjectDetailData, 'inspections' | 'templates' | 'briefings' | 'riskAssessments' | 'orders' | 'incidents'>,
  projectId: string, t: (key: string) => string): CompanyDocument[] {
  const rows: CompanyDocument[] = [];
  for (const item of data.inspections.filter(x => x.status === 'completed')) {
    const href = routeForInspection(item.source, item.id, true);
    if (href) rows.push({ key: `inspection:${item.id}`, title: inspectionDisplayName(data.templates.find(x => x.id === item.template_id)?.name), date: item.created_at, href, kind: 'checklist' });
  }
  for (const item of data.briefings.filter(x => x.status === 'completed')) rows.push({
    key: `briefing:${item.id}`, title: briefingTopicsLabel(item.topics, t), date: item.dateTime, href: `/briefings/${item.id}`, kind: 'toolbox',
  });
  for (const item of data.riskAssessments.filter(x => x.status === 'completed')) rows.push({
    key: `risk:${item.id}`, title: t(item.docType === 'ppe_determination' ? 'androidHome.ppe' : 'androidHome.risk'), date: item.updatedAt || item.createdAt,
    href: `/projects/${projectId}/risk-assessment/${item.id}`, kind: item.docType === 'ppe_determination' ? 'ppe' : 'risk',
  });
  for (const item of data.orders.filter(x => x.status === 'completed')) rows.push({
    key: `order:${item.id}`, title: t('androidHome.docs'), date: item.createdAt, href: `/orders/${item.id}`, kind: 'docs',
  });
  for (const item of data.incidents.filter(x => x.status === 'completed')) rows.push({
    key: `incident:${item.id}`, title: item.description || t('androidHome.incident'), date: item.created_at, href: `/incidents/${item.id}`, kind: 'incident',
  });
  return rows.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
}
