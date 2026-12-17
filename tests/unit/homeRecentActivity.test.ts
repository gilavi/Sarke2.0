import { describe, expect, it, vi } from 'vitest';
vi.mock('../../features/records/topics', () => ({ briefingTopicsLabel: (topics: string[]) => topics.join(', ') }));
import { recentActivity } from '../../features/android-home/recentActivity';
import { routeForInspection } from '../../lib/inspectionRouting';

const empty = { inspections: [], reports: [], orders: [], incidents: [], briefings: [], templates: [] };
const t = (key: string) => key;

describe('Home completed activity', () => {
  it('merges both timestamp conventions, sorts newest first, and caps the preview at three', () => {
    const result = recentActivity({ ...empty,
      reports: [{ id: 'r', status: 'completed', title: 'Report', created_at: '2026-12-01', updated_at: '2026-12-15' }] as any,
      orders: [{ id: 'o', status: 'completed', documentType: 'labor_safety_specialist', createdAt: '2026-12-16' }] as any,
      briefings: [{ id: 'b', status: 'completed', topics: ['custom:Safety'], createdAt: '2026-12-02', updatedAt: '2026-12-17' }] as any,
      incidents: [{ id: 'i', status: 'completed', description: 'Incident', created_at: '2026-12-03' }] as any,
    }, t);
    expect(result.map(item => item.id)).toEqual(['briefing-b', 'order-o', 'report-r']);
    expect(result.map(item => item.href)).toEqual(['/briefings/b', '/orders/o', '/reports/r']);
  });
  it('never leaks drafts into activity even when a query cache includes them', () => {
    const draft = { id: 'd', status: 'draft', created_at: '2099-01-01', createdAt: '2099-01-01' };
    const result = recentActivity({ ...empty, inspections: [draft], reports: [draft], orders: [draft],
      incidents: [draft], briefings: [draft] } as any, t);
    expect(result).toEqual([]);
  });
  it('resolves completed equipment through the canonical template-aware route', () => {
    const result = recentActivity({ ...empty,
      templates: [{ id: 't', name: 'მობილური კიბე', category: 'mobile_ladder_inspection' }] as any,
      inspections: [{ id: 'i', template_id: 't', status: 'completed', created_at: '2026-12-17' }] as any,
    }, t);
    expect(result[0].href).toBe(routeForInspection('mobile_ladder_inspection', 'i', true));
    expect(result[0].title).toBe('მობილური კიბე');
  });
  it('handles missing template metadata without hiding a completed inspection', () => {
    const result = recentActivity({ ...empty,
      inspections: [{ id: 'i', template_id: 'missing', status: 'completed', created_at: '2026-12-17' }] as any,
    }, t);
    expect(result[0].title).toBe('შემოწმების აქტი');
    expect(result[0].href).toBe(routeForInspection(undefined, 'i', true));
  });
});
