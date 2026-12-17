import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../lib/theme';
import { A11yText } from '../primitives/A11yText';
import { HubbleMark } from '../HubbleMark';

/** Replaces auth routes during the temporary Android sign-in pause. */
export function AuthMaintenanceNotice() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, gap: 20 }}>
        <HubbleMark size={64} color={theme.colors.ink} />
        <A11yText size="2xl" weight="bold" style={{ textAlign: 'center' }} accessibilityRole="header">
          {t('auth.maintenanceTitle')}
        </A11yText>
        <A11yText size="base" style={{ textAlign: 'center', lineHeight: 24 }}>
          {t('auth.maintenanceBody')}
        </A11yText>
      </View>
    </SafeAreaView>
  );
}
