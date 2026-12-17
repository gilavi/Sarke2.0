import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ paused: true, status: 'signedOut' }));
vi.mock('../../hooks/useAuthMaintenance', () => ({ useAuthMaintenance: () => state.paused }));
vi.mock('../../lib/session', () => ({ useSession: () => ({ state: { status: state.status } }) }));
vi.mock('expo-router', () => ({ Stack: () => <div data-testid="auth-routes" /> }));
vi.mock('../../components/auth/AuthMaintenanceNotice', () => ({
  AuthMaintenanceNotice: () => <div data-testid="maintenance-notice" />,
}));
import AuthLayout from '../../app/(auth)/_layout';

beforeEach(() => { state.paused = true; state.status = 'signedOut'; });
afterEach(cleanup);
describe('auth route maintenance gate', () => {
  it('does not mount login or registration routes for signed-out users', () => {
    render(<AuthLayout />);
    expect(screen.getByTestId('maintenance-notice')).toBeInTheDocument();
    expect(screen.queryByTestId('auth-routes')).not.toBeInTheDocument();
  });
  it('does not block an existing signed-in session', () => {
    state.status = 'signedIn';
    render(<AuthLayout />);
    expect(screen.getByTestId('auth-routes')).toBeInTheDocument();
    expect(screen.queryByTestId('maintenance-notice')).not.toBeInTheDocument();
  });
  it('restores auth routes when the pause expires or is removed', () => {
    const { rerender } = render(<AuthLayout />);
    state.paused = false;
    rerender(<AuthLayout />);
    expect(screen.getByTestId('auth-routes')).toBeInTheDocument();
    expect(screen.queryByTestId('maintenance-notice')).not.toBeInTheDocument();
  });
  it('does not briefly expose the forms during session bootstrap', () => {
    state.status = 'loading';
    render(<AuthLayout />);
    expect(screen.queryByTestId('auth-routes')).not.toBeInTheDocument();
  });
});
