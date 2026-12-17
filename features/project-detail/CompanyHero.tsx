import { Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ChevronLeft, Pencil, Map, MapPin } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { A11yText as Text } from '../../components/primitives/A11yText';
import { IconButton } from '../../components/primitives/IconButton';
import { PressBounce } from '../../components/animations/PressBounce';
import { ProjectCardMap } from '../../components/home/ProjectCardMap';
import { SkeletonMap } from '../../components/SkeletonMap';
import { useTheme } from '../../lib/theme';
import type { Project } from '../../types/models';

export function CompanyHero({ project, onMap, onEdit, onLogo }: {
  project: Project; onMap: () => void; onEdit: () => void; onLogo: () => void;
}) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const height = 210 + insets.top;
  const hasMap = project.latitude != null && project.longitude != null;
  return <View>
    <View style={{ height }}>
      <View style={[StyleSheet.absoluteFill, { top: insets.top }]}>
        {hasMap ? <ProjectCardMap projectId={project.id} latitude={project.latitude!} longitude={project.longitude!}
          width={width} height={height - insets.top} marker="pin" /> : <SkeletonMap onAddLocation={onEdit} />}
      </View>
      <View style={[styles.nav, { top: insets.top + 12 }]}>
        <IconButton icon={ChevronLeft} a11yLabel="უკან" variant="outline" size="lg" onPress={() => router.back()} />
        <IconButton icon={Pencil} a11yLabel="კომპანიის რედაქტირება" variant="outline" size="lg" onPress={onEdit} />
      </View>
      <PressBounce onPress={hasMap ? onMap : onEdit} accessibilityRole="button" accessibilityLabel={hasMap ? 'გახსნა რუკაზე' : 'მდებარეობის დამატება'}
        style={[styles.mapLink, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Map size={18} color={theme.colors.accent} /><Text style={{ color: theme.colors.ink, fontWeight: '700', fontSize: 14 }}>{hasMap ? 'გახსნა რუკაზე' : 'მდებარეობის დამატება'}</Text>
      </PressBounce>
    </View>
    <View style={styles.info}>
      <PressBounce onPress={onLogo} accessibilityRole="button" accessibilityLabel="ლოგოს შეცვლა"
        style={[styles.logo, { borderColor: theme.colors.background }]}>
        {project.logo ? <Image source={{ uri: project.logo }} style={StyleSheet.absoluteFill} contentFit="cover" />
          : <Text style={{ color: '#17181A', fontWeight: '800', fontSize: 24 }}>{(project.company_name || project.name || '?').slice(0, 2).toUpperCase()}</Text>}
      </PressBounce>
      <Text style={[styles.name, { color: theme.colors.ink }]}>{project.company_name || project.name}</Text>
      {!!project.address && <View style={styles.address}><MapPin size={17} color={theme.colors.inkSoft} />
        <Text style={{ flex: 1, color: theme.colors.inkSoft, fontSize: 13, lineHeight: 21 }}>{project.address}</Text></View>}
      {!!project.contact_phone && <PressBounce onPress={() => void Linking.openURL(`tel:${project.contact_phone}`)} accessibilityRole="button" accessibilityLabel="დარეკვა" style={{ paddingVertical: 8 }}>
        <Text style={{ color: theme.colors.inkSoft, fontSize: 13 }}>{project.contact_phone}</Text></PressBounce>}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  nav: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  mapLink: { position: 'absolute', right: 16, bottom: 24, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, borderRadius: 24, borderWidth: 1 },
  info: { paddingHorizontal: 20, paddingBottom: 12 },
  logo: { marginTop: -24, width: 78, height: 78, borderRadius: 25, borderWidth: 4, backgroundColor: '#E6F25A', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  name: { fontSize: 24, lineHeight: 34, fontWeight: '800', marginBottom: 8 },
  address: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
});
