import { Platform } from 'react-native';

// Inlined by Metro at publication. Empty/unset disables the pause. Use an
// absolute UTC deadline so late downloads cannot restart the 24-hour window.
export const AUTH_PAUSED_UNTIL = process.env.EXPO_PUBLIC_ANDROID_AUTH_PAUSED_UNTIL ?? '';

/** Whether new Android authentication is paused; never changes existing sessions. */
export function isAuthMaintenanceActive(
  platform: string = Platform.OS,
  now = Date.now(),
  until = AUTH_PAUSED_UNTIL,
): boolean {
  return platform === 'android' && now < Date.parse(until);
}

/** Reject a new sign-in/registration before contacting Supabase during the pause. */
export function assertAuthAvailable(): void {
  if (isAuthMaintenanceActive()) throw new Error('AuthMaintenance');
}
