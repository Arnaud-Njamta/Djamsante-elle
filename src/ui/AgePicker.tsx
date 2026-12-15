// Choix de l'âge : grand chiffre au centre et règle graduée qu'on fait glisser (ou qu'on touche).
// Lecteur d'écran : élément « réglable », balayer vers le haut ou le bas change l'âge d'un an.
import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { useLayout } from './layout';
import { NATIVE, PressableScale } from './motion';
import { font } from './theme';

export const AGE_MIN = 8;
export const AGE_MAX = 60;

export function AgePicker({ value, onChange, thisYear }: { value: number | null; onChange: (age: number) => void; thisYear: number }) {
  const { palette: p, t } = useSession();
  const q = t.questionnaire;
  const L = useLayout();
  const ITEM = L.tablet ? 72 : 58;
  const ages = Array.from({ length: AGE_MAX - AGE_MIN + 1 }, (_, i) => AGE_MIN + i);
  const [width, setWidth] = useState(0);
  const scrollRef = useRef<{ scrollTo?: (o: { x: number; animated: boolean }) => void } | null>(null);
  const x = useState(() => new Animated.Value(0))[0];
  const shown = value ?? 15;
  const pad = Math.max(0, (width - ITEM) / 2);

  const scrollTo = (age: number, animated: boolean) => scrollRef.current?.scrollTo?.({ x: (age - AGE_MIN) * ITEM, animated });
  useEffect(() => {
    if (width) scrollTo(shown, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / ITEM);
    const age = Math.min(AGE_MAX, Math.max(AGE_MIN, AGE_MIN + i));
    if (age !== value) onChange(age);
  };
  const step = (d: number) => {
    const age = Math.min(AGE_MAX, Math.max(AGE_MIN, shown + d));
    onChange(age);
    scrollTo(age, true);
  };

  // Sur le web, la fin d'un défilement n'émet pas toujours d'événement : on suit la position.
  const webTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // eslint-disable-next-line react-hooks/refs -- refs lues seulement dans les callbacks (gestes/événements), jamais au rendu
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x } } }], {
    useNativeDriver: NATIVE,
    listener:
      Platform.OS === 'web'
        ? (e: NativeSyntheticEvent<NativeScrollEvent>) => {
            const ev = { nativeEvent: { contentOffset: { x: e.nativeEvent.contentOffset.x } } } as NativeSyntheticEvent<NativeScrollEvent>;
            if (webTimer.current) clearTimeout(webTimer.current);
            webTimer.current = setTimeout(() => settle(ev), 140);
          }
        : undefined,
  });

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={q.quelAge}
      accessibilityValue={{ text: value == null ? q.ageGlisse : fill(q.ageValeur, { n: value }) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={{ gap: 14 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: L.tablet ? 40 : 22 }}>
        <PressableScale onPress={() => step(-1)} accessibilityLabel={q.ageMoins} pressedScale={0.85} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="minus" size={22} color={p.primary} />
        </PressableScale>
        <View style={{ alignItems: 'center', minWidth: 150 }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 84 : 64, lineHeight: L.tablet ? 92 : 72, letterSpacing: -3, color: value == null ? p.line : p.primary }}>{shown}</Text>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: p.muted }}>
            {value == null ? q.ageGlisse : `${fill(q.ageValeur, { n: value })} · ${fill(q.ageNee, { annee: thisYear - value })}`}
          </Text>
        </View>
        <PressableScale onPress={() => step(1)} accessibilityLabel={q.agePlus} pressedScale={0.85} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="plus" size={22} color={p.primary} />
        </PressableScale>
      </View>

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: ITEM + 34, borderRadius: 24, backgroundColor: p.surface, borderWidth: 1, borderColor: p.line, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: pad, top: 8, width: ITEM, height: ITEM, borderRadius: ITEM / 2, backgroundColor: p.lavender }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: width / 2 - 1.5, bottom: 4, width: 3, height: 16, borderRadius: 2, backgroundColor: p.primary }} />
        {width ? (
          <Animated.ScrollView
            ref={scrollRef as never}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={ITEM}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: pad }}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onMomentumScrollEnd={settle}
            onScrollEndDrag={(e) => {
              if (Platform.OS === 'android') settle(e);
            }}
            importantForAccessibility="no-hide-descendants"
          >
            {ages.map((a, i) => {
              const range = [(i - 2) * ITEM, (i - 1) * ITEM, i * ITEM, (i + 1) * ITEM, (i + 2) * ITEM];
              const scale = x.interpolate({ inputRange: range, outputRange: [0.7, 0.85, 1.25, 0.85, 0.7], extrapolate: 'clamp' });
              const opacity = x.interpolate({ inputRange: range, outputRange: [0.35, 0.6, 1, 0.6, 0.35], extrapolate: 'clamp' });
              return (
                <Pressable
                  key={a}
                  onPress={() => {
                    onChange(a);
                    scrollTo(a, true);
                  }}
                  style={{ width: ITEM, height: ITEM + 34, alignItems: 'center', paddingTop: 8 }}
                >
                  <Animated.View style={{ height: ITEM, alignItems: 'center', justifyContent: 'center', opacity, transform: [{ scale }] }}>
                    <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 24 : 20, color: a === value ? p.primary : p.ink }}>{a}</Text>
                  </Animated.View>
                  <View style={{ width: 2, height: a % 5 === 0 ? 12 : 6, borderRadius: 1, backgroundColor: p.line, marginTop: 2 }} />
                </Pressable>
              );
            })}
          </Animated.ScrollView>
        ) : null}
      </View>
    </View>
  );
}
