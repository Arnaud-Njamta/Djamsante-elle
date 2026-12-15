// Curseur de douleur de 0 à 10 avec visage (section 7) : on glisse ou on touche la piste.
// Le visage et la couleur changent avec le niveau ; lecteur d'écran : élément « réglable ».
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { useLayout } from './layout';
import { EASE, isReducedMotion, NATIVE } from './motion';
import { font } from './theme';

const LEVEL_COLORS = ['#5FD3C4', '#5FD3C4', '#8FD9B6', '#BFDB8F', '#E8D27A', '#F2C98A', '#F0A86E', '#E98A6A', '#E07A9A', '#C9506F', '#B83A62'];

export function PainFace({ level, size = 72 }: { level: number | null; size?: number }) {
  const n = level ?? 0;
  const k = n / 10;
  // Bouche : sourire (0) → ligne (5) → grimace (10). Sourcils qui se froncent après 5.
  const curve = 10 - k * 20;
  const brow = Math.max(0, k - 0.6) * 2.5 * 7;
  const color = level == null ? '#E9E5EE' : LEVEL_COLORS[n];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Circle cx={50} cy={50} r={46} fill={color} />
      <Circle cx={36} cy={44} r={5} fill="#241847" />
      <Circle cx={64} cy={44} r={5} fill="#241847" />
      {brow > 0 ? (
        <>
          <Path d={`M26 ${32 + brow / 2} L44 ${32 - brow / 2}`} stroke="#241847" strokeWidth={4} strokeLinecap="round" />
          <Path d={`M74 ${32 + brow / 2} L56 ${32 - brow / 2}`} stroke="#241847" strokeWidth={4} strokeLinecap="round" />
        </>
      ) : null}
      <Path d={`M32 ${66 - curve / 2} Q50 ${66 + curve} 68 ${66 - curve / 2}`} stroke="#241847" strokeWidth={5} fill="none" strokeLinecap="round" />
      {n >= 9 ? <Path d="M70 54 q4 8 0 12 q-4 -4 0 -12 Z" fill="#7FC8F0" /> : null}
    </Svg>
  );
}

export function PainSlider({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const { palette: p, t } = useSession();
  const r = t.ressenti;
  const L = useLayout();
  const [w, setW] = useState(0);
  const THUMB = L.tablet ? 44 : 38;
  const pos = useState(() => new Animated.Value(0))[0];
  const usable = Math.max(1, w - THUMB);
  const toX = (n: number) => (n / 10) * usable;

  const go = (n: number | null) => {
    const x = toX(n ?? 0);
    if (isReducedMotion()) pos.setValue(x);
    else Animated.timing(pos, { toValue: x, duration: 180, easing: EASE, useNativeDriver: NATIVE }).start();
  };
  useEffect(() => {
    go(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, usable]);
  const fromX = (x: number) => Math.min(10, Math.max(0, Math.round(((x - THUMB / 2) / usable) * 10)));
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  }, [onChange]);

  const pan = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs -- refs lues seulement dans les callbacks (gestes/événements), jamais au rendu
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => cb.current(fromX(e.nativeEvent.locationX)),
        onPanResponderMove: (e) => cb.current(fromX(e.nativeEvent.locationX)),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [usable, THUMB],
  );

  const color = value == null ? p.line : LEVEL_COLORS[value];
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <PainFace level={value} size={L.tablet ? 92 : 72} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 30 : 24, color: p.ink, letterSpacing: -0.6 }}>
            {value == null ? t.common.nePasPreciser : fill(r.douleurValeur, { n: value })}
          </Text>
          {value != null ? (
            <Pressable onPress={() => onChange(null)} accessibilityRole="button" hitSlop={8}>
              <Text style={{ fontFamily: font.bold, fontSize: 14, color: p.primary }}>{t.common.nePasPreciser}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      <View
        onLayout={(e) => {
          setW(e.nativeEvent.layout.width);
          pos.setValue(((value ?? 0) / 10) * Math.max(1, e.nativeEvent.layout.width - THUMB));
        }}
        {...pan.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={r.douleur}
        accessibilityValue={{ min: 0, max: 10, now: value ?? undefined, text: value == null ? t.common.nePasPreciser : fill(r.douleurValeur, { n: value }) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.min(10, Math.max(0, (value ?? -1) + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
        style={{ height: THUMB + 8, justifyContent: 'center' }}
      >
        <View pointerEvents="none" style={{ position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: 12, borderRadius: 6, flexDirection: 'row', overflow: 'hidden' }}>
          {LEVEL_COLORS.slice(0, 10).map((c, i) => (
            <View key={i} style={{ flex: 1, backgroundColor: c, opacity: value == null ? 0.35 : 1 }} />
          ))}
        </View>
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: p.surface, borderWidth: 4, borderColor: color, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3, transform: [{ translateX: pos }], alignItems: 'center', justifyContent: 'center', opacity: value == null ? 0.6 : 1 }}
        >
          <Text style={{ fontFamily: font.extrabold, fontSize: 14, color: p.ink }}>{value ?? '–'}</Text>
        </Animated.View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: THUMB / 2 - 11 }} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 11 }, (_, n) => (
          <Pressable key={n} onPress={() => onChange(n)} hitSlop={6} accessibilityLabel={fill(r.douleurValeur, { n })}>
            <Text style={{ width: 22, textAlign: 'center', fontFamily: value === n ? font.extrabold : font.semibold, fontSize: 13, color: value === n ? p.ink : p.muted }}>{n}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
