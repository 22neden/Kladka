import { Platform, useWindowDimensions } from 'react-native';

const WIDE = 1000;
export const SIDEBAR = 248;
export const FULL = 1180;
export const COLUMN = 760;
/** A computer screen: the menu stands on the left and cards form a grid. */
export function useWide() { return useWindowDimensions().width >= WIDE && Platform.OS === 'web'; }
export function useColumns() {
  const { width } = useWindowDimensions();
  return !useWide() ? 1 : width - SIDEBAR >= 1040 ? 3 : 2;
}
