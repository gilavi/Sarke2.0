import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ArrowRight, Lightbulb, ShieldCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { useTheme, withOpacity } from '../../lib/theme';
import { TIP_KEYS } from '../../lib/homeUtils';
import { a11y } from '../../lib/accessibility';

export function HomeTip() {
  const { theme, isDark } = useTheme();
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const day = Math.floor(Date.now() / 86400000);
  const tipIndex = (day + step) % TIP_KEYS.length;
  const category = tipIndex === 3 ? 'androidHome.report' : tipIndex === 2 ? 'androidHome.ppe' : 'androidHome.workAtHeight';
  return (
    <View style={[styles.card, { backgroundColor: withOpacity(theme.colors.highlight, isDark ? 0.07 : 0.05), borderColor: withOpacity(theme.colors.highlight, 0.25) }]}>
      <View style={[styles.stripe, { backgroundColor: theme.colors.highlight }]} />
      <View style={styles.watermark} pointerEvents="none">
        <ShieldCheck size={130} color={withOpacity(theme.colors.highlight, 0.1)} />
      </View>
      <View style={styles.tipHeading}>
        <View style={[styles.badge, { backgroundColor: theme.colors.neutral[900] }]}>
          <Lightbulb size={17} color={theme.colors.highlight} />
          <Text style={{ color: theme.colors.highlight, fontWeight: '700', fontSize: 13 }}>{t('androidHome.tipOfDay')}</Text>
        </View>
        <Text style={{ color: theme.colors.inkFaint, fontSize: 11, flexShrink: 1 }}>{t(category)}</Text>
      </View>
      <Text accessibilityLiveRegion="polite" style={[styles.body, { color: theme.colors.ink }]}>
        {t(TIP_KEYS[tipIndex])}
      </Text>
      <View style={styles.footer}>
        <View style={styles.dots} accessible={false}>
          {[0, 1, 2].map(i => <View key={i} style={{ width: i === step ? 18 : 6, height: 6, borderRadius: 4,
            backgroundColor: i === step ? (isDark ? theme.colors.highlight : theme.colors.ink) : theme.colors.border }} />)}
        </View>
        <PressBounce onPress={() => setStep(value => (value + 1) % 3)} {...a11y(t('androidHome.nextTip'), undefined, 'button')}
          style={styles.next}>
          <Text style={{ color: theme.colors.ink, fontWeight: '700', fontSize: 14 }}>{t('androidHome.nextTip')}</Text>
          <ArrowRight size={20} color={theme.colors.ink} />
        </PressBounce>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { margin: 20, marginTop: 28, borderRadius: 26, borderWidth: 1, padding: 22, overflow: 'hidden' },
  stripe: { position: 'absolute', left: 0, top: 20, bottom: 20, width: 4, borderRadius: 4 },
  watermark: { position: 'absolute', right: 0, top: 10 },
  badge: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12 },
  tipHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  body: { fontSize: 18, lineHeight: 29, fontWeight: '600', marginTop: 18, marginBottom: 18 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' },
  dots: { flexDirection: 'row', gap: 5 },
  next: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center' },
});
