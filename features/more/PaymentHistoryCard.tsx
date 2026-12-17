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

export function PaymentHistoryCard({ records }: { records: PaymentRecord[] }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const s = useMemo(() => getStyles(theme), [theme]);
  // No records (the common case - payments happen on the web platform):
  // render nothing rather than an empty "payment history" card.
  if (records.length === 0) return null;

  const STATUS_LABEL: Record<PaymentRecord['status'], string> = {
    success: t('more.paymentStatusPaid'),
    pending: t('more.paymentStatusPending'),
    failed: t('more.paymentStatusFailed'),
    refunded: t('more.paymentStatusRefunded'),
  };

  return (
    <Card style={{ marginHorizontal: 16 }}>
      <Text style={s.sectionHeader}>{t('more.paymentHistory')}</Text>
      <View style={{ gap: 0 }}>
        {records.map((rec, idx) => (
          <View key={rec.id}>
            {idx > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.hairline, marginLeft: 0 }} />}
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: theme.colors.ink }}>
                  {rec.amount != null ? `${rec.amount} ${rec.currency ?? ''}` : '-'}
                </Text>
                <Text style={{ fontSize: 12, color: theme.colors.inkSoft, marginTop: 2 }}>
                  {formatShortDate(rec.created_at)}
                </Text>
              </View>
              <View style={{
                backgroundColor: `${PAYMENT_STATUS_COLORS[rec.status]}20`,
                borderRadius: 6,
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: PAYMENT_STATUS_COLORS[rec.status] }}>
                  {STATUS_LABEL[rec.status]}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

// ───────── SUBSCRIPTION SECTION ─────────

