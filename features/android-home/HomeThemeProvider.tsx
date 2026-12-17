import { useMemo, type ReactNode } from 'react';
import { ThemeContext, useTheme } from '../../lib/ThemeContext';
import { homeTheme } from './homeTheme';

export function HomeThemeProvider({ children }: { children: ReactNode }) {
  const parent = useTheme();
  const value = useMemo(() => ({ ...parent, theme: homeTheme(parent.theme, parent.isDark) }), [parent]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
