// Le cycle vivant : une fleur qui s'ouvre et se referme au fil des phases, entourée de l'anneau du cycle.
// On peut parcourir les jours du doigt. Les images sont des rendus 3D faits pour l'application (docs/visuels.md).
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { addDays, diffDays, type CivilDate } from '../domain/dates.ts';
import { phaseDuJour, type Phase } from '../domain/phases.ts';
import { fill, formatDayMonth } from '../i18n/index.ts';
import { useSession } from '../state/session';
import type { CycleData } from '../state/useCycle';
import { useLayout } from './layout';
import { NATIVE, useReducedMotion } from './motion';
import { font } from './theme';

export type Scene = Phase | 'ensemble';
export const IMAGES: Record<Scene, number> = {
  regles: require('../../assets/scenes/regles.webp'),
  folliculaire: require('../../assets/scenes/folliculaire.webp'),
  ovulation: require('../../assets/scenes/ovulation.webp'),
  luteale: require('../../assets/scenes/luteale.webp'),
  premenstruelle: require('../../assets/scenes/premenstruelle.webp'),
  ensemble: require('../../assets/scenes/ensemble.webp'),
};
/** Couleur du bas de chaque image, pour fondre le texte dedans (contraste du blanc ≥ 4,5:1). */
export const TEINTES: Record<Scene, string> = {
  regles: '#3A0417',
  folliculaire: '#0A3A38',
  ovulation: '#5A2A10',
  luteale: '#2C1F5E',
  premenstruelle: '#121C47',
  ensemble: '#1C1740',
};
const ARCS: Record<Phase, string> = { regles: '#FF7D9C', folliculaire: '#7FE3D2', ovulation: '#FFD08A', luteale: '#C9B4FF', premenstruelle: '#8FA6FF' };

/** Image plein cadre qui respire lentement ; fixe si moins d'animations est demandé, absente en mode discret. */
export function SceneFond({ scene, children, height, largeur, style }: { scene: Scene; children?: React.ReactNode; height?: number; /** Largeur connue : l'image garde ses proportions en haut, la teinte continue dessous. */ largeur?: number; style?: object }) {
  const { discret } = useSession();
  const reduit = useReducedMotion();
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (reduit || discret) return;
    const aller = (toValue: number) => Animated.timing(v, { toValue, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE });
    const boucle = Animated.loop(Animated.sequence([aller(1), aller(0)]));
    boucle.start();
    return () => boucle.stop();
  }, [reduit, discret, v]);
  return (
    <View style={[{ height, borderRadius: 32, overflow: 'hidden', backgroundColor: TEINTES[scene] }, style]}>
      {discret ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '1.2deg'] }) }] }]}>
          <Image source={IMAGES[scene]} style={largeur ? { position: 'absolute', top: 0, left: 0, right: 0, height: largeur * 1.2 } : StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={reduit ? 0 : 700} accessibilityElementsHidden importantForAccessibility="no" />
          {/* Le bas de l'image se fond dans la teinte : aucune coupure sur un écran très haut. */}
          {largeur ? <LinearGradient colors={[`${TEINTES[scene]}00`, TEINTES[scene]]} style={{ position: 'absolute', left: 0, right: 0, top: largeur * 0.75, height: largeur * 0.46 }} /> : null}
        </Animated.View>
      )}
      {children}
    </View>
  );
}

const point = (c: number, r: number, f: number) => {
  const a = f * 2 * Math.PI - Math.PI / 2;
  return [c + r * Math.cos(a), c + r * Math.sin(a)];
};
function arc(c: number, r: number, de: number, a: number) {
  const span = Math.min(0.9999, a - de);
  if (span <= 0) return '';
  const [x1, y1] = point(c, r, de);
  const [x2, y2] = point(c, r, de + span);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${span > 0.5 ? 1 : 0} 1 ${x2} ${y2}`;
}

export function CycleVivant({ c }: { c: CycleData }) {
  const { t, lang, profil, discret } = useSession();
  const L = useLayout();
  const x = t.suivi;
  const [choisi, setChoisi] = useState<CivilDate | null>(null);
  const rail = useRef<ComponentRef<typeof ScrollView>>(null);
  const jour = choisi ?? c.today;
  const f = c.forecast;
  const ok = f?.status === 'ok' ? f : null;
  const dernier = c.periodes.at(-1);

  // Du premier jour des règles à la fin de la fourchette : rien n'est affiché au-delà de ce qu'on estime.
  const jours = useMemo(() => {
    if (!dernier) return [];
    const fin = ok && ok.fin > c.today ? ok.fin : c.today;
    const n = Math.min(120, diffDays(dernier.date_debut, fin) + 1);
    return Array.from({ length: Math.max(1, n) }, (_, i) => {
      const d = addDays(dernier.date_debut, i);
      return { d, phase: phaseDuJour(d, c.periodes, ok, c.today)?.phase ?? null, attendu: !!ok && d >= ok.debut && d <= ok.fin };
    });
  }, [dernier, ok, c.periodes, c.today]);

  const courant = jours.find((j) => j.d === jour);
  const suspendue = f?.status === 'aucune' && f.raison === 'suspendue';
  const enRetard = !!ok && ok.retard > 0 && jour >= c.today;
  const cle = suspendue ? 'suspendue' : enRetard ? 'retard' : (courant?.phase ?? (courant?.attendu ? 'premenstruelle' : 'inconnue'));
  const scene: Scene = suspendue ? 'folliculaire' : cle === 'retard' ? 'premenstruelle' : cle === 'inconnue' ? 'ensemble' : (cle as Phase);
  const ph = x.phases[cle as keyof typeof x.phases];
  const numero = dernier ? diffDays(dernier.date_debut, jour) + 1 : null;

  const LARGEUR_JOUR = 46;
  const index = jours.findIndex((j) => j.d === jour);
  useEffect(() => {
    rail.current?.scrollTo({ x: Math.max(0, index * LARGEUR_JOUR - 120), animated: choisi !== null });
  }, [index, choisi]);

  const large = Math.min(L.maxWidth, L.width - 2 * L.gutter);
  const H = L.tablet ? 840 : 690;
  const D = Math.min(L.tablet ? 500 : 298, large - 36);
  const total = Math.max(1, jours.length);
  const C = D / 2;
  const R = C - 9;
  const frac = numero ? (numero - 0.5) / total : 0;
  const [mx, my] = point(C, R, frac);

  let prochaines: string | null = null;
  if (ok) {
    const n = diffDays(c.today, ok.centre);
    prochaines = ok.retard > 1 ? fill(x.retard, { n: ok.retard }) : ok.retard === 1 ? x.retardUn : ok.debut <= c.today ? x.possible : n <= 1 ? x.demain : fill(x.dans, { n });
  }
  const source = ok ? (ok.cyclesUtilises >= 2 ? fill(x.appris, { n: ok.cyclesUtilises }) : ok.cyclesUtilises === 1 ? x.apprisUn : x.apprisDeclare) : null;

  return (
    <SceneFond scene={scene} height={H} largeur={large}>
      {numero && !suspendue && !profil?.masquer_estimation ? (
        <View style={{ position: 'absolute', top: L.tablet ? 26 : 18, left: 0, right: 0, alignItems: 'center' }} pointerEvents="none" accessible={false}>
          <Svg width={D} height={D}>
            <Circle cx={C} cy={C} r={R} stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={5} fill="none" />
            {jours.map((j, i) =>
              j.phase || j.attendu ? (
                <Path key={j.d} d={arc(C, R, (i + 0.12) / total, (i + 0.88) / total)} stroke={j.attendu && j.phase !== 'regles' ? ARCS.regles : ARCS[j.phase ?? 'regles']} strokeOpacity={j.d > c.today && j.attendu ? 0.6 : 1} strokeWidth={5} strokeLinecap="round" fill="none" />
              ) : null,
            )}
            <Circle cx={mx} cy={my} r={9} fill="#FFFFFF" />
            <Circle cx={mx} cy={my} r={4} fill={TEINTES[scene]} />
          </Svg>
        </View>
      ) : null}

      <LinearGradient colors={[`${TEINTES[scene]}00`, `${TEINTES[scene]}E6`, TEINTES[scene]]} locations={[0, 0.3, 0.5]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 84, paddingBottom: 18, gap: 4 }}>
        <View style={{ paddingHorizontal: L.tablet ? 32 : 20, gap: 4 }}>
          <Text style={[s.sur, { fontSize: 13 * L.scale }]}>
            {jour === c.today ? x.aujourdhui : formatDayMonth(lang, jour)}
            {numero ? ` · ${fill(x.jour, { n: numero })}` : ''}
          </Text>
          <Text accessibilityRole="header" style={{ fontFamily: font.extrabold, fontSize: 31 * L.scale, lineHeight: 37 * L.scale, letterSpacing: -1.1, color: '#FFFFFF' }}>
            {discret ? ph.court : ph.nom}
          </Text>
          <Text style={[s.texte, { fontSize: 15 * L.scale, lineHeight: 22 * L.scale }]}>{ph.texte}</Text>
          {ok ? (
            <View style={s.prochaines}>
              <Text style={s.petit}>{t.accueil.prochaines}</Text>
              <Text style={{ fontFamily: font.extrabold, fontSize: 17 * L.scale, color: '#FFFFFF' }}>{prochaines}</Text>
              <Text style={{ fontFamily: font.bold, fontSize: 14 * L.scale, color: '#FFFFFF' }}>{fill(t.accueil.entre, { debut: formatDayMonth(lang, ok.debut), fin: formatDayMonth(lang, ok.fin) })}</Text>
              <Text style={s.petit}>{source}</Text>
            </View>
          ) : null}
        </View>
        {jours.length > 1 ? (
          <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: L.tablet ? 28 : 16, paddingTop: 8 }}>
            {jours.map((j) => {
              const on = j.d === jour;
              const couleur = j.attendu && j.phase !== 'regles' ? ARCS.regles : j.phase ? ARCS[j.phase] : '#FFFFFF66';
              return (
                <Pressable
                  key={j.d}
                  onPress={() => setChoisi(j.d === c.today ? null : j.d)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${formatDayMonth(lang, j.d)}${j.phase ? `, ${x.phases[j.phase].court}` : ''}${j.attendu ? `, ${t.cycle.legendeFourchette}` : ''}`}
                  style={{ width: LARGEUR_JOUR, height: 58, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View style={{ width: 40, height: 54, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: on ? '#FFFFFF' : j.d === c.today ? '#FFFFFF33' : 'transparent' }}>
                    <Text style={{ fontFamily: font.extrabold, fontSize: 15, color: on ? TEINTES[scene] : '#FFFFFF', opacity: on || j.d <= c.today ? 1 : 0.85 }}>{Number(j.d.slice(8))}</Text>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: couleur, borderWidth: on ? 1 : 0, borderColor: TEINTES[scene] }} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </LinearGradient>
    </SceneFond>
  );
}

const s = StyleSheet.create({
  sur: { fontFamily: font.extrabold, letterSpacing: 0.4, color: '#FFFFFF' },
  texte: { fontFamily: font.medium, color: '#FFFFFFEB' },
  petit: { fontFamily: font.semibold, fontSize: 12.5, color: '#FFFFFFD9' },
  prochaines: { gap: 2, marginTop: 8, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#FFFFFF1F', borderWidth: 1, borderColor: '#FFFFFF33' },
});
