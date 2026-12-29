// Le fond de tous les écrans : un dégradé qui suit le moment du cycle, deux halos et des pétales 3D qui dérivent.
// Il reste décoratif : invisible pour les lecteurs d'écran, immobile si moins d'animations est demandé.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { createContext, memo, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { localToday } from '../domain/dates.ts';
import { phaseDuJour } from '../domain/phases.ts';
import { useSession } from '../state/session';
import { calculerPrevision } from '../state/useCycle';
import { AMBIANCES, HALO, type NomAmbiance } from './ambiances.ts';
import { NATIVE, useReducedMotion } from './motion';
import { light } from './palettes.ts';

const PETALES = { clair: require('../../assets/scenes/petales-clair.webp'), sombre: require('../../assets/scenes/petales-sombre.webp') };

const Ctx = createContext<NomAmbiance>('ensemble');
export const useAmbiance = () => useContext(Ctx);

/** Verrouillée, en mode discret ou sans estimation affichée, l'application garde l'ambiance neutre : le fond ne dit rien du cycle. */
export function AmbianceProvider({ children }: { children: ReactNode }) {
  const { repo, profil, dataVersion, discret } = useSession();
  const [lu, setLu] = useState<{ repo: unknown; nom: NomAmbiance } | null>(null);
  useEffect(() => {
    if (!repo || !profil) return;
    let annule = false;
    const today = localToday();
    repo
      .listPeriodes()
      .then((periodes) => {
        const phase = phaseDuJour(today, periodes, calculerPrevision(periodes, profil, today), today)?.phase;
        if (!annule) setLu({ repo, nom: phase ?? 'ensemble' });
      })
      .catch(() => {}); // base refermée pendant la lecture
    return () => {
      annule = true;
    };
  }, [repo, profil, dataVersion]);
  const nom = repo && lu?.repo === repo && !discret && !profil?.masquer_estimation ? lu.nom : 'ensemble';
  return <Ctx.Provider value={nom}>{children}</Ctx.Provider>;
}

export const Fond = memo(function Fond() {
  const { palette, discret } = useSession();
  const a = AMBIANCES[useAmbiance()];
  const reduit = useReducedMotion();
  const clair = palette === light;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (reduit || discret) return;
    const aller = (toValue: number) => Animated.timing(v, { toValue, duration: 16000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE });
    const boucle = Animated.loop(Animated.sequence([aller(1), aller(0)]));
    boucle.start();
    return () => boucle.stop();
  }, [reduit, discret, v]);
  const glisse = (de: number, vers: number) => v.interpolate({ inputRange: [0, 1], outputRange: [de, vers] });
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LinearGradient colors={clair ? a.clair : a.sombre} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      {discret ? null : (
        <>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              {a.halos.map((c, i) => (
                <RadialGradient key={c} id={`${id}${i}`} cx={i ? '0%' : '100%'} cy={i ? '88%' : '12%'} rx="75%" ry="38%">
                  <Stop offset="0" stopColor={c} stopOpacity={clair ? HALO.clair : HALO.sombre} />
                  <Stop offset="1" stopColor={c} stopOpacity={0} />
                </RadialGradient>
              ))}
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id}0)`} />
            <Rect width="100%" height="100%" fill={`url(#${id}1)`} />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: clair ? 0.8 : 0.5, transform: [{ translateY: glisse(-14, 18) }, { translateX: glisse(-5, 6) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-0.8deg', '1.4deg'] }) }, { scale: 1.06 }] }]}>
            <Image source={clair ? PETALES.clair : PETALES.sombre} style={StyleSheet.absoluteFill} contentFit="cover" transition={reduit ? 0 : 500} />
          </Animated.View>
        </>
      )}
    </View>
  );
});
