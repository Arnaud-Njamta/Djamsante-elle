// Anneau du cycle (section 7) : jour du cycle au centre, règles en arc plein, fourchette en pointillés.
import Svg, { Circle } from 'react-native-svg';
import { Text, View } from 'react-native';
import { useSession } from '../state/session';
import { font } from './theme';

export function CycleRing({ day, length, periodDays, forecastFrom, forecastTo, size = 200 }: { day: number; length: number; periodDays: number; forecastFrom?: number; forecastTo?: number; size?: number }) {
  const { palette: p, t } = useSession();
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = Math.max(length, day, forecastTo ?? 0);
  const arc = (from: number, to: number) => {
    const len = (Math.max(0, to - from) / total) * c;
    return { strokeDasharray: `${len} ${c}`, strokeDashoffset: -((from / total) * c) };
  };
  const angle = ((day - 0.5) / total) * 2 * Math.PI - Math.PI / 2;
  const cx = size / 2 + r * Math.cos(angle);
  const cy = size / 2 + r * Math.sin(angle);
  return (
    <View style={{ width: size, height: size, alignSelf: 'center' }} accessible accessibilityLabel={`${t.accueil.jourDuCycleLabel} : ${day}`}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={p.lavender} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={p.period} strokeWidth={stroke} fill="none" strokeLinecap="round" {...arc(0, periodDays)} />
        {forecastFrom !== undefined && forecastTo !== undefined ? (
          <Circle cx={size / 2} cy={size / 2} r={r - stroke / 2 - 6} stroke={p.primary} strokeWidth={3} fill="none" strokeDasharray="4 6" strokeDashoffset={-((forecastFrom / total) * 2 * Math.PI * (r - stroke / 2 - 6))} />
        ) : null}
      </Svg>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={cx} cy={cy} r={stroke / 2 + 3} fill={p.surface} stroke={p.teal} strokeWidth={4} />
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
        <Text style={{ fontFamily: font.extrabold, fontSize: 40, color: p.ink, letterSpacing: -1.5 }}>{day}</Text>
        <Text style={{ fontFamily: font.semibold, fontSize: 14, color: p.muted }}>{t.accueil.jourDuCycleLabel}</Text>
      </View>
    </View>
  );
}
