import { useRef } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { PressBounce } from '../../components/animations/PressBounce';
import { useTheme } from '../../lib/theme';
import { HOME_ACTIONS } from '../android-home/homeActions';
import { useCreateRiskAssessment } from '../risk-assessment/useCreateRiskAssessment';

export function CompanyActions({ projectId }: { projectId: string }) {
  const { theme } = useTheme();
  const { fontScale } = useWindowDimensions();
  const { t } = useTranslation();
  const router = useRouter();
  const rail = useRef<ScrollView>(null);
  const { create, creating } = useCreateRiskAssessment();
  const width = Math.max(94, 94 * Math.min(fontScale, 1.5));
  const open = async (action: typeof HOME_ACTIONS[number]) => {
    if (action.key === 'risk' || action.key === 'ppe') {
      const id = await create(projectId, action.key === 'ppe' ? 'ppe_determination' : 'risk_assessment');
      if (id) router.push(`/projects/${projectId}/risk-assessment/${id}` as never);
    } else {
      const path = action.key === 'docs' ? '/orders/new' : action.href;
      router.push(`${path}?projectId=${projectId}` as never);
    }
  };
  return <View style={{ marginTop: 12 }}>
    <View style={styles.heading}><Text style={[styles.title, { color: theme.colors.ink }]}>დოკუმენტის შევსება</Text>
      <PressBounce onPress={() => rail.current?.scrollToEnd({ animated: true })} accessibilityRole="button" accessibilityLabel="ყველა ფუნქციის ჩვენება" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ color: theme.colors.inkSoft, fontSize: 11 }}>გადაასქროლე →</Text></PressBounce></View>
    <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
      {HOME_ACTIONS.map(action => <PressBounce key={action.key} disabled={creating} onPress={() => void open(action)}
        accessibilityRole="button" accessibilityLabel={t(action.label)} style={[styles.tile, { width, opacity: creating ? 0.6 : 1, backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Image source={action.image} style={styles.image} contentFit="contain" />
        <View style={{ width: '100%' }}>{t(action.label).replace(/\s+\//g, '\u00a0/').split(/ +/).map((word, index) =>
          <Text key={index} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} android_hyphenationFrequency="none"
            style={{ fontSize: 11, lineHeight: 17, fontWeight: '600', textAlign: 'center', color: theme.colors.ink }}>{word}</Text>)}</View>
      </PressBounce>)}
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  heading: { paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '700', flexShrink: 1 },
  rail: { paddingHorizontal: 20, gap: 8, paddingBottom: 4, alignItems: 'stretch' },
  tile: { borderRadius: 22, borderWidth: 1, paddingHorizontal: 6, paddingVertical: 14, minHeight: 116, alignItems: 'center', gap: 8 },
  image: { width: 48, height: 48, borderRadius: 15 },
});
