import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { isAuthMaintenanceActive } from '../lib/authMaintenance';

/** Refresh the pause at expiry and on resume without signing anyone out. */
export function useAuthMaintenance(): boolean {
  const [paused, setPaused] = useState(() => isAuthMaintenanceActive());
  useEffect(() => {
    const refresh = () => setPaused(isAuthMaintenanceActive());
    const timer = setInterval(refresh, 1000);
    const subscription = AppState.addEventListener('change', refresh);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return paused;
}
