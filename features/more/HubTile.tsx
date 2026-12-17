import { useMemo, useRef, useState } from 'react';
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

import { getStyles } from './styles';
export function HubTile({
  title,
  icon,
  tint,
  bg,
  primary,
  secondary,
  badge,
  onPress,
}: {
  title: string;
  icon: LucideIcon;
  tint: string;
  bg: string;
  primary: string | null;
  secondary: string | null;
  badge?: string;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => getStyles(theme), [theme]);
  return (
    <Pressable onPress={onPress} style={styles.hubTileWrap} {...a11y(title, t('a11y.navigate'), 'button')}>
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={[styles.tileIcon, { backgroundColor: bg }]}>
            {(() => { const IconComp = icon; return <IconComp size={20} color={tint} strokeWidth={1.5} />; })()}
          </View>
          {badge ? (
            <Badge variant="warning" size="sm">{badge}</Badge>
          ) : null}
        </View>
        {primary === null ? (
          <Skeleton width={40} height={28} />
        ) : (
          <Text style={{ fontSize: 28, fontWeight: '900', fontFamily: theme.typography.fontFamily.display, color: theme.colors.ink }}>{primary}</Text>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontWeight: '600', color: theme.colors.ink }}>{title}</Text>
            {secondary === null ? (
              <Skeleton width={'70%'} height={11} />
            ) : (
              <Text style={{ fontSize: 11, color: theme.colors.inkSoft }} numberOfLines={1}>{secondary}</Text>
            )}
          </View>
          <ChevronRight size={14} color={theme.colors.inkFaint} strokeWidth={1.5} />
        </View>
      </Card>
    </Pressable>
  );
}

