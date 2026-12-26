// Anneau du cycle (section 7) : jour du cycle au centre, règles en arc plein, fourchette en pointillés.
// L'anneau se dessine en 0,4 s à l'ouverture (rien si le téléphone demande moins d'animations).
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSession } from '../state/session';
import { useLayout } from './layout';
import { useAnimatedValue } from './motion';
import { font } from './theme';

function point(cx: number, r: number, frac: number) {
  const a = frac * 2 * Math.PI - Math.PI / 2;
  return { x: cx + r * Math.cos(a), y: cx + r * Math.sin(a) };
}

/** Arc de cercle de « from » à « to » (fractions de tour, 0 = en haut, sens horaire). */
function arc(cx: number, r: number, from: number, to: number) {
  const span = Math.min(0.9999, Math.max(0, to - from));
  if (span <= 0) return '';
  const a = point(cx, r, from);
  const b = point(cx, r, from + span);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${span > 0.5 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

export function CycleRing({ day, length, periodDays, forecastFrom, forecastTo, size, sansDuree }: { day: number; length: number; periodDays: number; forecastFrom?: number; forecastTo?: number; size?: number; /** Estimation masquée : aucune durée de cycle affichée. */ sansDuree?: boolean }) {
  const { palette: p, t } = useSession();
  const L = useLayout();
  const S = size ?? (L.tablet ? 300 : 220);
  const stroke = S * 0.075;
  const cx = S / 2;
  const r = cx - stroke / 2 - 10;
  const total = Math.max(length, day, forecastTo ?? 0);

  // Progression animée de 0 à 1 ; l'anneau est redessiné à chaque image (une vingtaine de fois).
  const anim = useAnimatedValue(1, 700);
  const [k, setK] = useState(0);
  useEffect(() => {
    const id = anim.addListener(({ value }) => setK(value));
    return () => anim.removeListener(id);
  }, [anim]);

  const dayFrac = ((day - 0.5) / total) * k;
  const m = point(cx, r, dayFrac);
  const outer = r + stroke / 2 + 6;
  const ticks = Array.from({ length: total }, (_, i) => point(cx, r - stroke / 2 - 8, i / total));

  return (
    <View style={{ width: S, height: S, alignSelf: 'center' }} accessible accessibilityLabel={`${t.accueil.jourDuCycleLabel} : ${day}`}>
      <Svg width={S} height={S}>
        <Circle cx={cx} cy={cx} r={r} stroke={p.lavender} strokeWidth={stroke} fill="none" />
        {ticks.map((q, i) => (
          <Circle key={i} cx={q.x} cy={q.y} r={i % 7 === 0 ? 1.8 : 1.1} fill={p.muted} opacity={i < day ? 0.55 : 0.25} />
        ))}
        <Path d={arc(cx, r, 0, dayFrac)} stroke={p.primary2} strokeOpacity={0.35} strokeWidth={stroke} fill="none" strokeLinecap="round" />
        <Path d={arc(cx, r, 0, (periodDays / total) * k)} stroke={p.period} strokeWidth={stroke} fill="none" strokeLinecap="round" />
        {forecastFrom !== undefined && forecastTo !== undefined ? (
          <Path d={arc(cx, outer, forecastFrom / total, (forecastFrom + (forecastTo - forecastFrom) * k) / total)} stroke={p.primary} strokeWidth={3} strokeDasharray="5 6" strokeLinecap="round" fill="none" />
        ) : null}
        <Circle cx={m.x} cy={m.y} r={stroke / 2 + 4} fill={p.surface} stroke={p.teal} strokeWidth={4} />
        <Circle cx={m.x} cy={m.y} r={3} fill={p.teal} />
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
        <Text style={{ fontFamily: font.semibold, fontSize: S * 0.058, color: p.muted }}>{t.accueil.jourDuCycleLabel}</Text>
        <Text style={{ fontFamily: font.extrabold, fontSize: S * 0.24, lineHeight: S * 0.28, color: p.ink, letterSpacing: -2 }}>{Math.max(1, Math.round(day * k))}</Text>
        {sansDuree ? null : <Text style={{ fontFamily: font.bold, fontSize: S * 0.05, color: p.primary }}>/ {length}</Text>}
      </View>
    </View>
  );
}
