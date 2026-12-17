import { describe, expect, it, vi } from 'vitest';
vi.mock('../../features/records/topics', () => ({ briefingTopicsLabel: (topics: string[]) => topics.join(', ') }));
import { companyDocuments } from '../../features/project-detail/buildCompanyDocuments';

describe('company document overview', () => {
  it('merges completed records by date, excludes drafts, preserves equipment and company-specific routes', () => {
    const rows = companyDocuments({
      templates: [{ id: 'template', name: 'Full equipment title' }],
      inspections: [{ id: 'inspection', template_id: 'template', source: 'bobcat', status: 'completed', created_at: '2026-12-10' },
        { id: 'unfinished', status: 'draft', created_at: '2026-12-18' }],
      briefings: [{ id: 'briefing', status: 'completed', topics: ['Safety'], dateTime: '2026-12-16' }],
      riskAssessments: [{ id: 'ppe', docType: 'ppe_determination', status: 'completed', createdAt: '2026-12-11', updatedAt: '2026-12-17' }],
      orders: [], incidents: [],
    } as any, 'company-a', key => key);
    expect(rows.map(x => x.key)).toEqual(['risk:ppe', 'briefing:briefing', 'inspection:inspection']);
    expect(rows[0]).toMatchObject({ kind: 'ppe', href: '/projects/company-a/risk-assessment/ppe' });
    expect(rows[2]).toMatchObject({ title: 'Full equipment title', href: '/inspections/bobcat/inspection' });
  });
  it('does not manufacture records for a newly added company', () => {
    expect(companyDocuments({ templates: [], inspections: [], briefings: [], riskAssessments: [], orders: [], incidents: [] }, 'new', k => k)).toEqual([]);
  });
});
