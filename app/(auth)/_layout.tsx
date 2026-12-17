import { Stack } from 'expo-router';
import { useAuthMaintenance } from '../../hooks/useAuthMaintenance';
import { useSession } from '../../lib/session';
import { AuthMaintenanceNotice } from '../../components/auth/AuthMaintenanceNotice';

export default function AuthLayout() {
  const paused = useAuthMaintenance();
  const { state } = useSession();
  if (paused && state.status !== 'signedIn') return <AuthMaintenanceNotice />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
