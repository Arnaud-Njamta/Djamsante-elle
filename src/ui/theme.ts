// Thème unique (section 7) : palette du prototype Canva, contrastes vérifiés (WCAG ≥ 4,5:1).
// Un seul fichier, pour s'aligner plus tard sur la charte DjamSanté.
import { useColorScheme } from 'react-native';

export const light = {
  paper: '#FAF9F7',
  surface: '#FFFFFF',
  ink: '#241847',
  muted: '#6B6580',
  line: '#ECE8F2',
  primary: '#5034A3',
  primary2: '#7055C6',
  onPrimary: '#FFFFFF',
  lavender: '#EEE9FB',
  teal: '#08796F',
  mint: '#D9F4EF',
  onMint: '#135A56',
  period: '#B83A62',
  periodSoft: '#F9E3EA',
  caution: '#FFF3DF',
  onCaution: '#785220',
  danger: '#A03142',
  dangerSoft: '#FBE8E8',
  heroFrom: '#4D329C',
  heroTo: '#8467CF',
  onHero: '#FFFFFF',
  onHeroMuted: '#EEE9FF',
  heroEyebrow: '#D8F9F4',
  shadow: '#2A1B5B',
};

export type Palette = typeof light;

export const dark: Palette = {
  paper: '#16112B',
  surface: '#1F1838',
  ink: '#EDE9F7',
  muted: '#B4ADC8',
  line: '#352C55',
  primary: '#A996F0',
  primary2: '#8D78E0',
  onPrimary: '#16112B',
  lavender: '#2A2147',
  teal: '#5FD3C4',
  mint: '#12332F',
  onMint: '#9BE6DA',
  period: '#E07A9A',
  periodSoft: '#3B1F2C',
  caution: '#3A2C14',
  onCaution: '#F2C98A',
  danger: '#F19AA6',
  dangerSoft: '#3A1A20',
  heroFrom: '#3A2678',
  heroTo: '#5E47A8',
  onHero: '#FFFFFF',
  onHeroMuted: '#E2DBFF',
  heroEyebrow: '#BFF3EC',
  shadow: '#000000',
};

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
