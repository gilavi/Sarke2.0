import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ kind: 'risk', replace: vi.fn(), create: vi.fn() }));
vi.mock('expo-router', () => ({ useRouter: () => ({ replace: mocks.replace, back: vi.fn() }),
  useLocalSearchParams: () => ({ kind: mocks.kind }), Stack: { Screen: () => null } }));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../lib/theme', async () => (await import('../mocks/rn-ui')).themeMock());
vi.mock('../../components/FlowHeader', () => ({ FlowHeader: () => null }));
vi.mock('../../components/home/ProjectPickerSheet', () => ({ ProjectPickerSheet: () => null }));
vi.mock('../../components/inspection-steps/ProjectPickerStep', () => ({ ProjectPickerStep: ({ onSelect }: any) =>
  <button onClick={() => onSelect({ id: 'chosen-company' })}>choose company</button> }));
vi.mock('../../components/primitives/A11yText', () => ({ A11yText: ({ children }: any) => <span>{children}</span> }));
vi.mock('../../components/ui', () => ({ Button: ({ title, onPress, disabled }: any) =>
  <button disabled={disabled} onClick={onPress}>{title}</button> }));
vi.mock('../../lib/apiHooks', () => ({ useProjects: () => ({ data: [] }), useTemplates: () => ({ data: [] }) }));
vi.mock('../../features/risk-assessment/useCreateRiskAssessment', () => ({ useCreateRiskAssessment: () => ({ create: mocks.create, creating: false }) }));
import { HomeProjectActionScreen } from '../../features/android-home/HomeProjectActionScreen';

beforeEach(() => { vi.clearAllMocks(); mocks.kind = 'risk'; mocks.create.mockResolvedValue('new-risk-id'); });
afterEach(cleanup);
describe('project-aware Home actions', () => {
  it('waits for explicit company selection without creating drafts on mount', () => {
    render(<HomeProjectActionScreen />);
    expect(screen.getByRole('button', { name: 'flowProjectPicker.continueButton' })).toBeDisabled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it.each([['risk', 'risk_assessment'], ['ppe', 'ppe_determination']])('opens the selected company %s editor', async (kind, docType) => {
    mocks.kind = kind;
    render(<HomeProjectActionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'choose company' }));
    fireEvent.click(screen.getByRole('button', { name: 'flowProjectPicker.continueButton' }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/projects/chosen-company/risk-assessment/new-risk-id'));
    expect(mocks.create).toHaveBeenCalledWith('chosen-company', docType);
  });
  it('passes projectId to organizational documents without creating a risk draft', () => {
    mocks.kind = 'docs';
    render(<HomeProjectActionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'choose company' }));
    fireEvent.click(screen.getByRole('button', { name: 'flowProjectPicker.continueButton' }));
    expect(mocks.replace).toHaveBeenCalledWith('/orders/new?projectId=chosen-company');
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('does not navigate when draft creation fails', async () => {
    mocks.create.mockResolvedValue(null);
    render(<HomeProjectActionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'choose company' }));
    fireEvent.click(screen.getByRole('button', { name: 'flowProjectPicker.continueButton' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
    expect(mocks.replace).not.toHaveBeenCalled();
  });
  it('rejects an unknown deep-link action instead of creating the wrong document', () => {
    mocks.kind = 'invalid';
    render(<HomeProjectActionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'choose company' }));
    expect(screen.getByRole('button', { name: 'flowProjectPicker.continueButton' })).toBeDisabled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
