import type { Theme } from '../../lib/theme';

export const HOME_COLORS = {
  lime: '#E6F25A', black: '#17181A', light: '#FAFAF7', dark: '#111214', orange: '#E2622F',
} as const;

/** Scoped Android Home palette; does not mutate the shared app theme. */
export function homeTheme(base: Theme, dark: boolean): Theme {
  return {
    ...base,
    colors: {
      ...base.colors,
      background: dark ? HOME_COLORS.dark : HOME_COLORS.light,
      surface: dark ? '#1D1E21' : '#FFFFFF',
      card: dark ? '#1D1E21' : '#FFFFFF',
      ink: dark ? HOME_COLORS.light : HOME_COLORS.black,
      inkSoft: dark ? '#B3B4AE' : '#696C65', inkFaint: dark ? '#A1A49E' : '#696C65',
      border: dark ? '#2C2E31' : '#E6E5DF', hairline: dark ? '#2C2E31' : '#E6E5DF',
      highlight: HOME_COLORS.lime, accent: HOME_COLORS.orange,
      neutral: { ...base.colors.neutral, 900: HOME_COLORS.black },
    },
    typography: { ...base.typography, fontFamily: {
      ...base.typography.fontFamily,
      body: 'NotoSansGeorgian-400', bodyMedium: 'NotoSansGeorgian-600',
      bodySemiBold: 'NotoSansGeorgian-600', bodyBold: 'NotoSansGeorgian-700',
      heading: 'NotoSansGeorgian-700', headingMedium: 'NotoSansGeorgian-600', display: 'NotoSansGeorgian-800',
    } },
  };
}
