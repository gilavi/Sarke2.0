import type { ImageSourcePropType } from 'react-native';

/** Other platforms retain the original category artwork in InspectionTypeAvatar. */
export function inspectionArtwork(_category: string | null | undefined, _templateId?: string): ImageSourcePropType | undefined {
  return undefined;
}
