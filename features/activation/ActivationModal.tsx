import { ACTIVATION_PRICE_LABEL } from '../../supabase/functions/_shared/activation';
import { Modal, View } from 'react-native';
import { X, LockKeyhole } from 'lucide-react-native';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { Button } from '../../components/primitives/Button';
import { IconButton } from '../../components/primitives/IconButton';
import { HomeThemeProvider } from '../android-home/HomeThemeProvider';
import { useTheme } from '../../lib/theme';
import { ACTIVATION_BODY, ACTIVATION_FAILED, ACTIVATION_TITLE } from './policy';

type Props = { visible: boolean; failed: boolean; busy: boolean; onClose: () => void; onActivate: () => void };
export function ActivationModal(props: Props) {
  return <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose} statusBarTranslucent>
    <HomeThemeProvider><Content {...props} /></HomeThemeProvider>
  </Modal>;
}
function Content({ failed, busy, onClose, onActivate }: Props) {
  const { theme } = useTheme();
  return <View style={{ flex: 1, backgroundColor: '#00000099', justifyContent: 'center', padding: 24 }}>
    <View accessibilityViewIsModal style={{ backgroundColor: theme.colors.surface, borderRadius: 28, padding: 24, gap: 20, maxWidth: 460, width: '100%', alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <LockKeyhole size={30} color="#E2622F" />
        <IconButton icon={X} a11yLabel="დახურვა" onPress={onClose} variant="ghost" />
      </View>
      <Text accessibilityRole="header" style={{ color: theme.colors.ink, fontWeight: '800', fontSize: 23 }}>{ACTIVATION_TITLE}</Text>
      <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.inkSoft, fontSize: 16, lineHeight: 25 }}>{failed ? ACTIVATION_FAILED : ACTIVATION_BODY}</Text>
      <Text style={{ color: theme.colors.inkSoft }}>{ACTIVATION_PRICE_LABEL} ₾ · 30 კალენდარული დღე</Text>
      <Button title={ACTIVATION_TITLE} loading={busy} onPress={onActivate} size="lg" style={{ backgroundColor: '#E6F25A' }} />
    </View>
  </View>;
}
