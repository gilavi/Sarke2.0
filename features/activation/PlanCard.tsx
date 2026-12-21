import { View } from 'react-native';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { Button } from '../../components/primitives/Button';
import { HomeThemeProvider } from '../android-home/HomeThemeProvider';
import { useTheme } from '../../lib/theme';
import { useActivation } from './ActivationProvider';
import { daysRemaining, ACTIVATION_TITLE } from './policy';

export function PlanCard() { return <HomeThemeProvider><PlanContent /></HomeThemeProvider>; }
function PlanContent() {
  const { theme } = useTheme();
  const { active, expiresAt, loading, prompt, lifetime } = useActivation();
  return <View style={{ marginHorizontal: 16, padding: 20, gap: 12, borderRadius: 24, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border }}>
    <Text accessibilityRole="header" style={{ color: theme.colors.ink, fontSize: 21, fontWeight: '800' }}>გეგმა</Text>
    <Text style={{ color: theme.colors.ink }}>{loading ? 'მოწმდება…' : active ? 'პაკეტი აქტიურია' : 'პაკეტი არ არის აქტიური'}</Text>
    {lifetime ? <Text style={{ color: theme.colors.inkSoft }}>მუდმივი სრული წვდომა · უვადო</Text> : <>
      <Text style={{ color: theme.colors.inkSoft }}>პაკეტის ვადა: 30 კალენდარული დღე</Text>
      {expiresAt && <Text style={{ color: theme.colors.inkSoft }}>ვადა: {new Date(expiresAt).toLocaleString('ka-GE')}</Text>}
      <Text style={{ color: theme.colors.inkSoft }}>დარჩენილია: {active ? daysRemaining(expiresAt) : 0} დღე</Text>
    </>}
    {!active && <Button title={ACTIVATION_TITLE} onPress={prompt} style={{ backgroundColor: '#E6F25A' }} />}
  </View>;
}
