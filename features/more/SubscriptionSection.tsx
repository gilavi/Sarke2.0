import { useMemo, useRef, useState } from 'react';
import { getStyles } from './styles';
import {
  Alert,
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
import { usePdfUsage, useInvalidatePdfUsage, type PdfUsage } from '../../lib/usePdfUsage';
import { formatShortDate } from '../../lib/formatDate';
import { supabase } from '../../lib/supabase';

import { a11y } from '../../lib/accessibility';
import { useTranslation } from 'react-i18next';
import { saveLanguage } from '../../lib/i18n';
import i18n from '../../lib/i18n';
import { REGULATIONS } from '../../lib/regulations';
import { relativeTime } from '../../lib/homeUtils';
import { PAYMENT_STATUS_COLORS } from '../../lib/statusColors';
import type { PaymentRecord, Project, Qualification, Template } from '../../types/models';

export function SubscriptionSection({ pdfUsage }: { pdfUsage: PdfUsage | undefined }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const s = useMemo(() => getStyles(theme), [theme]);
  const invalidatePdfUsage = useInvalidatePdfUsage();
  const { state } = useSession();

  if (!pdfUsage) return null;

  const { status, count, limit, expiresAt } = pdfUsage;

  const confirmCancel = () => {
    const until = expiresAt ? formatShortDate(expiresAt) : null;
    const userId = state.status === 'signedIn' ? state.session.user.id : null;
    Alert.alert(
      t('more.cancelSubTitle'),
      until
        ? t('more.cancelSubBodyUntil', { until })
        : t('more.cancelSubBody'),
      [
        { text: t('common.back'), style: 'cancel' },
        {
          text: t('common.cancel'),
          style: 'destructive',
          onPress: async () => {
            if (!userId) {
              toast.error(t('more.sessionMissing'));
              return;
            }
            try {
              const { error } = await supabase.rpc('cancel_subscription', { user_id: userId });
              if (error) throw error;
              invalidatePdfUsage();
              toast.success(until ? t('more.cancelSubSuccessUntil', { until }) : t('more.cancelSubSuccess'));
            } catch (e) {
              console.error('cancel_subscription failed:', e);
              toast.error(t('errors.deleteFailed'));
            }
          },
        },
      ],
    );
  };

  return (
    <View style={{ marginHorizontal: 16, gap: 0 }}>
      {/* Section label - "გეგმა" (plan), not "გამოწერა" (subscription): accurate
          for free users and keeps the More tab free of purchase vocabulary
          (Apple guideline 3.1.1). */}
      <Text style={[s.sectionHeader, { marginBottom: 8 }]}>{t('more.planSection')}</Text>

      {status === 'active' ? (
        <Card style={{ gap: 12 }}>
          {/* PRO badge row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={s.proBadge}>
              <Text style={s.proBadgeText}>PRO ✓</Text>
            </View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.colors.ink }}>Hubble Pro</Text>
          </View>

          {/* Expiry */}
          {expiresAt && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CalendarDays size={15} color={theme.colors.inkSoft} strokeWidth={1.5} />
              <Text style={{ fontSize: 13, color: theme.colors.inkSoft }}>
                {t('more.proActiveUntil', { date: formatShortDate(expiresAt) })}
              </Text>
            </View>
          )}

          {/* Perk line */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Infinity size={15} color={theme.colors.inkSoft} strokeWidth={1.5} />
            <Text style={{ fontSize: 13, color: theme.colors.inkSoft }}>{t('more.unlimitedPdf')}</Text>
          </View>

          {/* Cancel link */}
          <Pressable
            onPress={confirmCancel}
            hitSlop={8}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, alignSelf: 'flex-start' })}
            {...a11y(t('more.cancelSub'), undefined, 'button')}
          >
            <Text style={{ fontSize: 13, color: theme.colors.danger, fontWeight: '600' }}>
              {t('more.cancelSub')}
            </Text>
          </Pressable>
        </Card>
      ) : status === 'expired' ? (
        <Card style={{ gap: 12 }}>
          {/* Expired amber banner */}
          <View style={[s.expiredBanner]}>
            <TriangleAlert size={16} color={theme.colors.warn} strokeWidth={1.5} />
            <Text style={[s.expiredBannerText]}>{t('more.proExpired')}</Text>
          </View>

          {/* PDF usage */}
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: theme.colors.inkSoft }}>{t('more.pdfUsage')}</Text>
              <Text style={{ fontSize: 13, fontWeight: '600', color: theme.colors.warn }}>
                {`${count} / ${limit}`}
              </Text>
            </View>
            <ProgressBar value={count} max={limit} locked />
          </View>
        </Card>
      ) : (
        /* free */
        <Card style={{ gap: 12 }}>
          {/* Plan label + count */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: theme.colors.ink }}>{t('more.freePlan')}</Text>
            <Text style={{ fontSize: 13, color: count >= limit ? theme.colors.warn : theme.colors.inkSoft }}>
              {t('more.pdfUsed', { count, limit })}
            </Text>
          </View>

          <ProgressBar value={count} max={limit} locked={count >= limit} />
        </Card>
      )}
    </View>
  );
}

function ProgressBar({ value, max, locked }: { value: number; max: number; locked: boolean }) {
  const { theme } = useTheme();
  const pct = `${Math.min(100, Math.round((value / max) * 100))}%` as const;
  return (
    <View style={{ height: 6, backgroundColor: theme.colors.surfaceSecondary, borderRadius: 3, overflow: 'hidden' }}>
      <View style={{
        width: pct,
        height: '100%',
        backgroundColor: locked ? theme.colors.warn : theme.colors.accent,
        borderRadius: 3,
      }} />
    </View>
  );
}

// ───────── HELPERS ─────────

