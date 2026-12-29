// Thème unique (section 7) : palette du prototype Canva, contrastes vérifiés (WCAG ≥ 4,5:1).
// Un seul fichier, pour s'aligner plus tard sur la charte DjamSanté.
import { useColorScheme } from 'react-native';
import { dark, light, type Palette } from './palettes.ts';

export { dark, light, type Palette };

export const font = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
};

/** Typographie éditoriale du magazine (titres seulement) ; Manrope reste la police de l'interface. */
export const editorial = { semibold: 'Fraunces_600SemiBold', bold: 'Fraunces_700Bold' };

export const radius = { card: 24, hero: 28, button: 16, chip: 13, pill: 999 };
export const space = (n: number) => n * 4;
export const SCREEN_PADDING = 20;
export const TOUCH = 48;

export type ThemePref = 'systeme' | 'clair' | 'sombre';

export function usePalette(pref: ThemePref = 'systeme'): Palette {
  const scheme = useColorScheme();
  const isDark = pref === 'sombre' || (pref === 'systeme' && scheme === 'dark');
  return isDark ? dark : light;
}
