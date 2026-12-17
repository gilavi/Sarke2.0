import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ push: vi.fn(), create: vi.fn(), creating: false }));
vi.mock('expo-router', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('expo-image', () => ({ Image: () => null }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../lib/theme', async () => (await import('../mocks/rn-ui')).themeMock());
vi.mock('../../components/primitives/A11yText', () => ({ A11yText: ({ children }: any) => <span>{children}</span> }));
vi.mock('../../components/animations/PressBounce', () => ({ PressBounce: ({ children, onPress, disabled, accessibilityLabel }: any) =>
  <button disabled={disabled} onClick={onPress} aria-label={accessibilityLabel}>{children}</button> }));
vi.mock('../../features/risk-assessment/useCreateRiskAssessment', () => ({ useCreateRiskAssessment: () => ({ create: mocks.create, creating: mocks.creating }) }));
// Load the real action definitions while replacing only Metro's binary asset require().
vi.mock('../../features/android-home/homeActions', async () => {
  const fs = await import('node:fs');
  const ts = await import('typescript');
  const source = fs.readFileSync('features/android-home/homeActions.ts', 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports: any = {}; new Function('exports', 'require', js)(exports, () => 1); return exports;
});
import { CompanyActions } from '../../features/project-detail/CompanyActions';
beforeEach(() => { vi.clearAllMocks(); mocks.creating = false; mocks.create.mockResolvedValue('new-record'); });
afterEach(cleanup);
describe('company action rail', () => {
  it('does not create records just by opening the company', () => {
    render(<CompanyActions projectId="company-a" />); expect(mocks.create).not.toHaveBeenCalled();
  });
  it.each([['report', '/reports/new'], ['toolbox', '/briefings/new'], ['checklist', '/inspections/new'], ['incident', '/incidents/new'], ['docs', '/orders/new']])('keeps company context for %s', (key, path) => {
    render(<CompanyActions projectId="company-a" />);
    fireEvent.click(screen.getByRole('button', { name: `androidHome.${key}` }));
    expect(mocks.push).toHaveBeenCalledWith(`${path}?projectId=company-a`);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it.each([['risk', 'risk_assessment'], ['ppe', 'ppe_determination']])('creates the correct %s draft only after a tap', async (key, type) => {
    render(<CompanyActions projectId="company-a" />);
    fireEvent.click(screen.getByRole('button', { name: `androidHome.${key}` }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/projects/company-a/risk-assessment/new-record'));
    expect(mocks.create).toHaveBeenCalledWith('company-a', type);
  });
  it('stays on the page if draft creation fails', async () => {
    mocks.create.mockResolvedValue(null); render(<CompanyActions projectId="company-a" />);
    fireEvent.click(screen.getByRole('button', { name: 'androidHome.risk' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce()); expect(mocks.push).not.toHaveBeenCalled();
  });
});
