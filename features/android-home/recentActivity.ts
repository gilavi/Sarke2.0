import type { Briefing, Incident, Inspection, Order, Report, Template } from '../../types/models';
import { inspectionDisplayName } from '../../lib/shared/documentName';
import { routeForInspection } from '../../lib/inspectionRouting';
import { briefingTopicsLabel } from '../records/topics';
import { ORDER_DOCUMENT_TYPE_LABEL } from '../../types/models';

export interface HomeActivity {
  id: string; title: string; date: string; href: string;
  kind: 'checklist' | 'incident' | 'toolbox' | 'report' | 'docs';
}

/** Merge completed records across projects; drafts must never appear in this feed. */
export function recentActivity(data: {
  inspections: Inspection[]; reports: Report[]; orders: Order[];
  incidents: Incident[]; briefings: Briefing[]; templates: Template[];
}, t: (key: string, options?: any) => string): HomeActivity[] {
  const items: HomeActivity[] = [];
  data.inspections.filter(item => item.status === 'completed').forEach(item => {
    const template = data.templates.find(value => value.id === item.template_id);
    items.push({ id: `inspection-${item.id}`, kind: 'checklist', title: inspectionDisplayName(template?.name),
      date: item.updated_at || item.created_at, href: routeForInspection(template?.category, item.id, true) });
  });
  data.reports.filter(item => item.status === 'completed').forEach(item => items.push({
    id: `report-${item.id}`, kind: 'report', title: item.title || t('androidHome.report'),
    date: item.updated_at || item.created_at, href: `/reports/${item.id}`,
  }));
  data.orders.filter(item => item.status === 'completed').forEach(item => items.push({
    id: `order-${item.id}`, kind: 'docs', title: ORDER_DOCUMENT_TYPE_LABEL[item.documentType] || t('androidHome.docs'),
    date: item.updatedAt || item.createdAt, href: `/orders/${item.id}`,
  }));
  data.incidents.filter(item => item.status === 'completed').forEach(item => items.push({
    id: `incident-${item.id}`, kind: 'incident', title: item.description || t('androidHome.incident'),
    date: item.updated_at || item.created_at, href: `/incidents/${item.id}`,
  }));
  data.briefings.filter(item => item.status === 'completed').forEach(item => items.push({
    id: `briefing-${item.id}`, kind: 'toolbox', title: briefingTopicsLabel(item.topics, t) || t('androidHome.toolbox'),
    date: item.updatedAt || item.createdAt, href: `/briefings/${item.id}`,
  }));
  return items.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0)).slice(0, 3);
}
