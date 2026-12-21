import { ScrollView, StyleSheet, View } from 'react-native';
import { Bell, TriangleAlert } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import Svg, { Path } from 'react-native-svg';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { IconButton } from '../../components/primitives/IconButton';
import { RefreshControl } from '../../components/primitives';
import { PressBounce } from '../../components/animations/PressBounce';
import { PendingSyncSection } from '../../components/PendingSyncSection';
import { useTheme, withOpacity } from '../../lib/theme';
import { useSession } from '../../lib/session';
import { useQualifications, useOverdueCount, useTemplates, useProjectStats, useProjects, invalidateRecordLists } from '../../lib/apiHooks';
import { isExpiringSoon } from '../../lib/services';
import { greetingFor, todayFormatted } from '../../lib/homeUtils';
import { a11y } from '../../lib/accessibility';
import { HomeProjects } from './HomeProjects';
import { HomeActionGrid } from './HomeActionGrid';
import { HomeActivity } from './HomeActivity';
import { HomeTip } from './HomeTip';
import { HomeThemeProvider } from './HomeThemeProvider';
import { ActivationBoundary } from '../activation/ActivationBoundary';
import { SupportButton } from '../support/SupportButton';

/** Android-only Home composition. iOS keeps the existing home.tsx route. */
export function AndroidHomeScreen() {
  return <HomeThemeProvider><HomeContent /></HomeThemeProvider>;
}

function HomeContent() {
  const { theme, isDark } = useTheme();
  const { state } = useSession();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const qc = useQueryClient();
  const certs = useQualifications();
  const templates = useTemplates();
  const stats = useProjectStats();
  const projects = useProjects();
  const overdue = useOverdueCount();
  const expiring = (certs.data ?? []).filter(isExpiringSoon).length;
  const needsCertificates = !!projects.data?.length && certs.isSuccess && !certs.data?.length;
  const name = state.status === 'signedIn' ? state.user?.first_name ?? '' : '';
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {isDark && <View style={StyleSheet.absoluteFillObject} pointerEvents="none" accessible={false}>
        <Svg width="100%" height="100%" viewBox="0 0 390 900" preserveAspectRatio="xMidYMin slice">
          <Path d="M60 -50L32 950 M200 -50L224 950 M290 -50L350 950 M-40 230L430 130 M-40 490L430 410 M-40 790L430 650"
            stroke={withOpacity(theme.colors.ink, 0.035)} strokeWidth={8} fill="none" />
        </Svg>
      </View>}
      <ScrollView contentInsetAdjustmentBehavior="never" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 84 + insets.bottom }}
        refreshControl={<RefreshControl queries={[certs, templates, stats]} onRefresh={() => invalidateRecordLists(qc)} />}>
        <View style={styles.hero}>
          <View style={styles.dateRow}>
            <Text style={[styles.date, { color: theme.colors.inkFaint }]}>{todayFormatted(i18n.language)}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
            <SupportButton />
            <ActivationBoundary><View>
              <IconButton icon={Bell} size="lg" variant="outline" a11yLabel={t('androidHome.reminders')}
                onPress={() => router.push('/(tabs)/calendar')} style={{ backgroundColor: theme.colors.surface }} />
              {overdue > 0 && <View pointerEvents="none" style={[styles.badge, { backgroundColor: theme.colors.accent, borderColor: theme.colors.surface }]} />}
            </View></ActivationBoundary></View>
          </View>
          <Text style={[styles.greeting, { color: theme.colors.ink }]}>{greetingFor(name, t)}</Text>
        </View>
        <ActivationBoundary>
        <HomeProjects />
        <HomeActionGrid />
        <PendingSyncSection />
        <HomeActivity />
        <HomeTip />
        {(expiring > 0 || needsCertificates) && <PressBounce style={[styles.warning, { backgroundColor: theme.colors.warnSoft }]}
          onPress={() => router.push('/qualifications' as never)} {...a11y(t('home.qualificationsLabel'), undefined, 'button')}>
          <TriangleAlert size={20} color={theme.colors.warn} />
          <Text style={{ flex: 1, color: theme.colors.neutral[900] }}>{needsCertificates ? t('home.uploadCertificates') : `${expiring} ${t('home.certExpiringSuffix')}`}</Text>
        </PressBounce>}
        </ActivationBoundary>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hero: { paddingHorizontal: 20 },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  date: { fontSize: 14, flex: 1 },
  greeting: { fontSize: 30, lineHeight: 40, fontWeight: '800', marginTop: 4, maxWidth: 540 },
  badge: { position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 6, borderWidth: 2 },
  warning: { marginHorizontal: 20, borderRadius: 16, padding: 16, flexDirection: 'row', gap: 12 },
});
