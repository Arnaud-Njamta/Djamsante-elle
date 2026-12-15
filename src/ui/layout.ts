// Mise en page adaptée à la taille de l'écran : téléphone, grand téléphone, tablette (iPad).
// Sur tablette, le contenu reste centré dans une colonne lisible et tout grandit un peu.
import { useWindowDimensions } from 'react-native';

export type Layout = {
  width: number;
  height: number;
  /** Tablette : le plus petit côté dépasse 600 points (iPad, tablettes Android). */
  tablet: boolean;
  /** Largeur suffisante pour deux colonnes (iPad en paysage, ou iPad en portrait). */
  wide: boolean;
  /** Largeur maximale de la colonne de contenu. */
  maxWidth: number;
  /** Assez large pour deux panneaux côte à côte (iPad en paysage). */
  split: boolean;
  /** Multiplicateur des tailles de texte et d'éléments. */
  scale: number;
  /** Marge latérale de l'écran. */
  gutter: number;
};

export function computeLayout(width: number, height: number): Layout {
  const tablet = Math.min(width, height) >= 600;
  const maxWidth = tablet ? (width >= 1000 ? 980 : 760) : 560;
  return {
    width,
    height,
    tablet,
    wide: width >= 740,
    split: width >= 1000,
    maxWidth,
    scale: tablet ? 1.14 : width >= 400 ? 1.03 : 1,
    gutter: tablet ? 32 : 20,
  };
}

export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  return computeLayout(width, height);
}
