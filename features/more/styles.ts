import { StyleSheet } from 'react-native';
import type { Theme } from '../../lib/theme';
export function getStyles(theme: Theme) {
  return StyleSheet.create({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      paddingHorizontal: 16,
      gap: 12,
    },
    hubTileWrap: {
      width: '48%',
    },
    tileIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    settingsCard: {
      backgroundColor: theme.colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.hairline,
      overflow: 'hidden',
      marginBottom: 24,
      paddingVertical: 8,
    },
    settingsHeader: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.colors.inkSoft,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 4,
    },
    settingsSectionTitle: {
      fontSize: 20,
      fontWeight: '800',
      fontFamily: theme.typography.fontFamily.display,
      color: theme.colors.ink,
      paddingHorizontal: 16,
      marginBottom: 10,
    },
    settingsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 18,
    },
    settingsLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: '500',
      color: theme.colors.ink,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.hairline,
      marginLeft: 46,
    },
    sectionHeader: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.colors.inkFaint,
      textTransform: 'uppercase' as const,
      letterSpacing: 0.6,
      marginBottom: 4,
    },
    proBadge: {
      backgroundColor: theme.colors.semantic.successSoft,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    proBadgeText: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.colors.semantic.success,
      letterSpacing: 0.3,
    },
    expiredBanner: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 6,
      backgroundColor: theme.colors.warnSoft,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    expiredBannerText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.colors.warn,
    },
    emptyScaffold: {
      alignItems: 'center' as const,
      paddingVertical: 24,
      gap: 8,
    },
    emptyScaffoldText: {
      fontSize: 13,
      color: theme.colors.inkFaint,
      textAlign: 'center' as const,
      lineHeight: 19,
    },
  });
}
