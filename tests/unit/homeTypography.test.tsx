import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
import { A11yText } from '../../components/primitives/A11yText';
import { ThemeContext } from '../../lib/ThemeContext';
import { lightTheme, type Theme } from '../../lib/theme';
import { homeTheme } from '../../features/android-home/homeTheme';

afterEach(cleanup);
function renderText(theme: Theme, style?: Parameters<typeof A11yText>[0]['style']) {
  render(<ThemeContext.Provider value={{ theme, isDark: false, mode: 'light', setMode: vi.fn() }}>
    <A11yText style={style}>ქართული ABC</A11yText>
  </ThemeContext.Provider>);
  return getComputedStyle(screen.getByText('ქართული ABC'));
}
describe('scoped Georgian typography', () => {
  it('keeps the original system font and weight outside Home', () => {
    const result = renderText(lightTheme, { fontWeight: '700' });
    expect(result.fontFamily).not.toContain('NotoSans');
    expect(result.fontWeight).toBe('700');
  });
  it.each(['400', '600', '700', '800'] as const)('uses the real %s face without synthetic bold', weight => {
    const result = renderText(homeTheme(lightTheme, false), { fontWeight: weight });
    expect(result.fontFamily).toContain(`NotoSansGeorgian-${weight}`);
    expect(result.fontWeight).toBe('normal');
  });
  it('preserves explicit monospace overrides', () => {
    const result = renderText(homeTheme(lightTheme, false), { fontFamily: 'JetBrainsMono-Regular', fontWeight: '700' });
    expect(result.fontFamily).toContain('JetBrainsMono-Regular');
    expect(result.fontWeight).toBe('700');
  });
  it('does not mutate the shared palette when switching Home themes', () => {
    homeTheme(lightTheme, true);
    expect(lightTheme.colors.background).toBe('#FFFFFF');
    expect(lightTheme.typography.fontFamily.body).toBeUndefined();
  });
});
