import type { ImageSourcePropType } from 'react-native';
import { LARGE_LOADER_TEMPLATE_ID } from '../types/bobcat';

const artwork: Partial<Record<string, ImageSourcePropType>> = {
  xaracho: require('../assets/images/inspection-actions/facade-scaffold.jpg'),
  harness: require('../assets/images/inspection-actions/harness.jpg'),
  general_equipment: require('../assets/images/inspection-actions/general-equipment.jpg'),
  cargo_platform: require('../assets/images/inspection-actions/cargo-platform.jpg'),
  safety_net_inspection: require('../assets/images/inspection-actions/safety-net.jpg'),
  lifting_accessories_inspection: require('../assets/images/inspection-actions/lifting-equipment.jpg'),
  fall_protection_inspection: require('../assets/images/inspection-actions/fall-protection.png'),
  bobcat: require('../assets/images/inspection-actions/bobcat.jpg'),
};
const largeLoader = require('../assets/images/inspection-actions/large-loader.jpg');

/** Supplied Android artwork; the loader variant is identified by its template ID. */
export function inspectionArtwork(category: string | null | undefined, templateId?: string): ImageSourcePropType | undefined {
  if (category === 'bobcat' && templateId === LARGE_LOADER_TEMPLATE_ID) return largeLoader;
  return category ? artwork[category] : undefined;
}
