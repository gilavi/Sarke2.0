import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { Card } from '../../components/ui';
import { useTheme } from '../../lib/theme';
import { formatShortDate } from '../../lib/formatDate';
import type { PdfUsage } from '../../lib/usePdfUsage';

export function SubscriptionSection({ pdfUsage }: { pdfUsage: PdfUsage | undefined }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  if (!pdfUsage) return null;
  const { status, expiresAt } = pdfUsage;
  return <View style={{ marginHorizontal: 16, gap: 8 }}>
    <Text style={{ color: theme.colors.ink, fontWeight: '700' }}>{t('more.planSection')}</Text>
    <Card style={{ gap: 12 }}>
      <Text style={{ color: theme.colors.ink, fontWeight: '600' }}>
        {status === 'active' ? 'Hubble Pro' : status === 'expired' ? t('more.proExpired') : t('more.freePlan')}
      </Text>
      {expiresAt && <Text style={{ color: theme.colors.inkSoft }}>{t('more.proActiveUntil', { date: formatShortDate(expiresAt) })}</Text>}
      <Text style={{ color: theme.colors.inkSoft }}>
        {status === 'active' ? t('more.unlimitedPdf') : t('components.subscriptionNotice.body')}
      </Text>
    </Card>
  </View>;
}
