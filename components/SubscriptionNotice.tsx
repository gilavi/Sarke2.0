import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';
import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { A11yText as Text } from './primitives/A11yText';
import { useTheme } from '../lib/theme';
import { ActivationModal } from '../features/activation/ActivationModal';
import { useActivation } from '../features/activation/ActivationProvider';

interface Props {
  visible: boolean;
  onClose: () => void;
}

/** Package-required notice. Android uses the same activation checkout as Home. */
export function SubscriptionNotice(props: Props) {
  return Platform.OS === 'android' ? <AndroidNotice {...props} /> : <PackageNotice {...props} />;
}
function AndroidNotice({ visible, onClose }: Props) {
  const { checkout } = useActivation();
  return <ActivationModal visible={visible} failed={false} busy={false} onClose={onClose}
    onActivate={() => { onClose(); void checkout(); }} />;
}
function PackageNotice({ visible, onClose }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const s = useMemo(() => makeStyles(theme), [theme]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.card}>
          <View style={s.iconWrap}>
            <Lock size={26} color={theme.colors.warn} strokeWidth={1.5} />
          </View>

          <Text style={s.title}>{t('components.subscriptionNotice.title')}</Text>
          <Text style={s.body}>{t('components.subscriptionNotice.body')}</Text>


          <Pressable
            style={({ pressed }) => [s.btn, pressed && s.pressed]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          >
            <Text style={s.btnText}>{t('common.close')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 28,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: theme.colors.background,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
      padding: 24,
      alignItems: 'center',
      gap: 10,
    },
    iconWrap: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.colors.warnSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    title: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.colors.ink,
      textAlign: 'center',
    },
    body: {
      fontSize: 14,
      color: theme.colors.inkSoft,
      textAlign: 'center',
      lineHeight: 21,
    },
    usage: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.inkFaint,
      marginTop: 2,
    },
    btn: {
      alignSelf: 'stretch',
      marginTop: 10,
      paddingVertical: 13,
      borderRadius: 12,
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceSecondary,
    },
    btnText: {
      fontSize: 15,
      fontWeight: '600',
      color: theme.colors.ink,
    },
    pressed: {
      opacity: 0.7,
    },
  });
