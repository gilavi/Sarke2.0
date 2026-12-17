import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { RefreshControl } from '../../components/primitives';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronRight, CalendarDays, Infinity, TriangleAlert, Moon, Languages, FileText, Box, ExternalLink, LogOut, Clock, Award, BookOpen, PencilLine } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Badge, Card } from '../../components/ui';
import { Skeleton } from '../../components/Skeleton';
import { UserAvatar } from '../../components/UserAvatar';
import { useSession } from '../../lib/session';
import { isExpiringSoon } from '../../lib/services';
import {
  useCalendarEvents,
  useInspectionCounts,
  useOverdueCount,
  usePaymentHistory,
  useProjects,
  useQualifications,
  useTemplates,
} from '../../lib/apiHooks';
import { useToast } from '../../lib/toast';
import { useTheme, type Theme } from '../../lib/theme';
import { CustomDropdown } from '../../components/ui/CustomDropdown';
import { usePdfUsage } from '../../lib/usePdfUsage';

import { a11y } from '../../lib/accessibility';
import { useTranslation } from 'react-i18next';
import { saveLanguage } from '../../lib/i18n';
import i18n from '../../lib/i18n';
import { REGULATIONS } from '../../lib/regulations';
import { relativeTime } from '../../lib/homeUtils';

import { PaymentHistoryCard } from '../../features/more/PaymentHistoryCard';
import { SubscriptionSection } from '../../features/more/SubscriptionSection';
import { HubTile } from '../../features/more/HubTile';
import { getStyles } from '../../features/more/styles';
import { PlanCard } from '../../features/activation/PlanCard';
import { useActivation } from '../../features/activation/ActivationProvider';

export default function MoreScreen() {
  const { theme, isDark, mode, setMode } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => getStyles(theme), [theme]);

  const { state, signOut } = useSession();
  const navigator = useRouter();
  const access = useActivation();
  const router = { push: (href: Parameters<typeof navigator.push>[0]) => {
    if (href === '/profile' || String(href).startsWith('/terms')) navigator.push(href);
    else access.guard(() => navigator.push(href));
  } };
  const toast = useToast();
  const [langPickerOpen, setLangPickerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const signingOutGuard = useRef(false);
  const pdfUsage = usePdfUsage().data;
  const countsQ = useInspectionCounts();
  const certsQ = useQualifications();
  const templatesQ = useTemplates();
  const projectsQ = useProjects();
  const paymentHistoryQ = usePaymentHistory();
  const calendarEvents = useCalendarEvents();
  const overdueCount = useOverdueCount();
  const upcomingCount = calendarEvents.filter(e => !e.isPast).length;

  const counts = countsQ.data ?? { total: 0, drafts: 0, completed: 0, latestCreatedAt: null };
  const certs = certsQ.data ?? [];
  const templates = templatesQ.data ?? [];
  const projects = projectsQ.data ?? [];
  const loaded = !countsQ.isLoading && !certsQ.isLoading && !templatesQ.isLoading && !projectsQ.isLoading;

  const user = state.status === 'signedIn' ? state.user : null;
  const completed = counts.completed;
  const drafts = counts.drafts;
  const expiring = certs.filter(isExpiringSoon).length;
  const systemTpl = templates.filter(tpl => tpl.is_system).length;

  const onToggleDark = (val: boolean) => {
    setMode(val ? 'dark' : 'light');
  };

  const onChangeLang = async (lng: 'ka' | 'en') => {
    await saveLanguage(lng);
    toast.success(t('notifications.languageChanged'));
  };

  const handleLogout = () => {
    if (signingOutGuard.current || signingOut) return;
    Alert.alert(t('more.signOutConfirmTitle'), t('more.signOutConfirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('more.signOut'),
        style: 'destructive',
        onPress: async () => {
          if (signingOutGuard.current) return;
          signingOutGuard.current = true;
          setSigningOut(true);
          try {
            await signOut();
            await AsyncStorage.removeItem('@auth:email').catch(() => {});
            toast.success(t('notifications.signedOut'));
          } catch (e) {
            signingOutGuard.current = false;
            setSigningOut(false);
            toast.error(t('notifications.signOutFailed'));
          }
        },
      },
    ]);
  };


  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['top', 'bottom']}>
      {/* paddingBottom must clear the absolutely-positioned tab bar
          (56px above the bottom safe inset — see app/(tabs)/_layout.tsx) */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 80, gap: 18 }}
        refreshControl={
          <RefreshControl
            queries={[countsQ, certsQ, templatesQ, projectsQ, paymentHistoryQ]}
            onRefresh={async () => { await access.refresh(); }}
          />
        }
      >
        <Text style={{ fontSize: 28, fontWeight: '800', fontFamily: theme.typography.fontFamily.display, paddingHorizontal: 20, color: theme.colors.ink }}>
          {t('more.title')}
        </Text>

        {/* Profile */}
        <Card
          style={{ marginHorizontal: 16 }}
          onPress={() => router.push('/profile')}
          a11y={a11y(t('profile.title'), t('a11y.resumeDraft'), 'button')}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <UserAvatar user={user} size={56} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600', fontSize: 17, color: theme.colors.ink }}>
                {`${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || '-'}
              </Text>
              <Text style={{ color: theme.colors.inkSoft, fontSize: 12 }}>{user?.email ?? ''}</Text>
            </View>
            <ChevronRight size={18} color={theme.colors.inkFaint} strokeWidth={1.5} />
          </View>
        </Card>

        {Platform.OS === 'android' ? <PlanCard /> : <SubscriptionSection pdfUsage={pdfUsage} />}

        <PaymentHistoryCard records={paymentHistoryQ.data ?? []} />

        {/* Hub tiles */}
        <View style={styles.grid}>
          <HubTile
            title={t('tabs.calendar')}
            icon={CalendarDays}
            tint={theme.colors.semantic.success}
            bg={theme.colors.semantic.successSoft}
            primary={loaded ? `${upcomingCount}` : null}
            secondary={loaded ? (overdueCount > 0 ? t('projects.overdueCount', { count: overdueCount }) : t('calendar.filterUpcoming')) : null}
            onPress={() => router.push('/(tabs)/calendar')}
          />
          <HubTile
            title={t('more.history')}
            icon={Clock}
            tint={theme.colors.accent}
            bg={theme.colors.accentSoft}
            primary={loaded ? `${counts.total}` : null}
            secondary={loaded ? (counts.latestCreatedAt ? `${t('more.lastInspection', { date: relativeTime(counts.latestCreatedAt, t, i18n.language) })}` : t('more.emptyLast')) : null}
            onPress={() => router.push('/history')}
          />
          <HubTile
            title={t('more.drafts')}
            icon={PencilLine}
            tint={theme.colors.warn}
            bg={theme.colors.warnSoft}
            primary={loaded ? `${drafts}` : null}
            secondary={loaded ? (drafts > 0 ? t('more.draftsPending') : t('more.draftsEmpty')) : null}
            onPress={() => router.push('/drafts')}
          />
          <HubTile
            title={t('more.qualifications')}
            icon={Award}
            tint={theme.colors.certTint}
            bg={theme.colors.certSoft}
            primary={loaded ? `${certs.length}` : null}
            secondary={loaded ? (expiring > 0 ? t('more.expiringCount', { count: expiring }) : certs.length === 0 ? t('more.uploadPrompt') : t('more.allActive')) : null}
            badge={loaded && expiring > 0 ? t('more.expiringCount', { count: expiring }) : undefined}
            onPress={() => router.push('/qualifications' as any)}
          />
          <HubTile
            title={t('more.templates')}
            icon={FileText}
            tint={theme.colors.harnessTint}
            bg={theme.colors.harnessSoft}
            primary={loaded ? `${templates.length}` : null}
            secondary={loaded ? (systemTpl === templates.length ? t('more.system') : `${systemTpl} ${t('more.system')}`) : null}
            onPress={() => router.push('/templates')}
          />
          <HubTile
            title={t('more.regulations')}
            icon={BookOpen}
            tint={theme.colors.regsTint}
            bg={theme.colors.regsSoft}
            primary={String(REGULATIONS.length)}
            secondary={t('more.document')}
            onPress={() => router.push('/(tabs)/regulations')}
          />
        </View>

        {/* Settings */}
        <Text style={styles.settingsSectionTitle}>{t('more.settings')}</Text>
        <Card style={[styles.settingsCard, { marginHorizontal: 16 }]}>
          <View style={styles.settingsRow}>
            <Moon size={18} color={theme.colors.inkSoft} strokeWidth={1.5} />
            <Text style={styles.settingsLabel}>{t('more.darkMode')}</Text>
            <Switch
              value={isDark}
              onValueChange={onToggleDark}
              trackColor={{ false: theme.colors.inkFaint, true: theme.colors.accent }}
              thumbColor={theme.colors.white}
            />
          </View>
          <View style={styles.divider} />

          <Pressable onPress={() => setLangPickerOpen(true)} style={styles.settingsRow} {...a11y(t('more.language'), undefined, 'button')}>
            <Languages size={18} color={theme.colors.inkSoft} strokeWidth={1.5} />
            <Text style={styles.settingsLabel}>{t('more.language')}</Text>
            <Text style={{ fontSize: 13, color: theme.colors.inkSoft }}>{i18n.language === 'ka' ? 'ქართული' : 'English'}</Text>
            <ChevronRight size={16} color={theme.colors.inkFaint} strokeWidth={1.5} />
          </Pressable>
          <CustomDropdown
            label="ენა / LANGUAGE"
            options={[
              { label: 'ქართული', value: 'ka' },
              { label: 'English', value: 'en' },
            ]}
            value={i18n.language}
            onChange={(lang) => onChangeLang(lang as 'ka' | 'en')}
            open={langPickerOpen}
            onOpenChange={setLangPickerOpen}
          />
          <View style={styles.divider} />

          <Pressable onPress={() => router.push('/terms?mode=view')} style={styles.settingsRow} {...a11y(t('more.terms'), undefined, 'button')}>
            <FileText size={18} color={theme.colors.inkSoft} strokeWidth={1.5} />
            <Text style={styles.settingsLabel}>{t('more.terms')}</Text>
            <ChevronRight size={16} color={theme.colors.inkFaint} strokeWidth={1.5} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable onPress={() => router.push('/guide')} style={styles.settingsRow} {...a11y(t('more.scaffold3dGuide'), undefined, 'button')}>
            <Box size={18} color={theme.colors.inkSoft} strokeWidth={1.5} />
            <Text style={styles.settingsLabel}>{t('more.scaffold3dGuide')}</Text>
            <Badge variant="default" size="sm">BETA</Badge>
            <ChevronRight size={16} color={theme.colors.inkFaint} strokeWidth={1.5} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            onPress={() => router.push('/safety-3d')}
            style={styles.settingsRow}
            {...a11y(t('more.guide3dSafety'), undefined, 'button')}
          >
            <Box size={18} color={theme.colors.inkSoft} strokeWidth={1.5} />
            <Text style={styles.settingsLabel}>{t('more.guide3dSafety')}</Text>
            <Badge variant="default" size="sm">BETA</Badge>
            <ExternalLink size={16} color={theme.colors.inkFaint} strokeWidth={1.5} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable onPress={handleLogout} disabled={signingOut} style={[styles.settingsRow, signingOut && { opacity: 0.5 }]} {...a11y(t('more.signOut'), undefined, 'button')}>
            <LogOut size={18} color={signingOut ? theme.colors.inkFaint : theme.colors.danger} strokeWidth={1.5} />
            <Text style={{ flex: 1, fontSize: 15, fontWeight: '500', color: signingOut ? theme.colors.inkFaint : theme.colors.danger }}>{t('more.signOut')}</Text>
          </Pressable>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

// ───────── PAYMENT HISTORY ─────────

// Status badge colours come from the canonical semantic palette
// (lib/statusColors.ts PAYMENT_STATUS_COLORS) — never inline iOS system hexes.
