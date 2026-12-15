// Clavier du code : gros boutons dans le tiers bas de l'écran, utilisable d'une main.
// Les points se remplissent avec un petit rebond ; un code refusé fait trembler la ligne de points.
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { PIN_MAX_LENGTH, PIN_MIN_LENGTH } from '../security/pin.ts';
import { useSession } from '../state/session';
import { useLayout } from './layout';
import { isReducedMotion, NATIVE, PressableScale } from './motion';
import { font } from './theme';

function Dot({ on, color }: { on: boolean; color: string }) {
  const v = useState(() => new Animated.Value(on ? 1 : 0))[0];
  useEffect(() => {
    if (isReducedMotion()) v.setValue(on ? 1 : 0);
    else Animated.spring(v, { toValue: on ? 1 : 0, useNativeDriver: NATIVE, speed: 30, bounciness: 12 }).start();
  }, [on, v]);
  return (
    <View style={[styles.dot, { borderColor: color }]}>
      <Animated.View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color, transform: [{ scale: v }] }} />
    </View>
  );
}

export function PinPad({ value, onChange, onSubmit, busy, label, errorKey }: { value: string; onChange: (v: string) => void; onSubmit: () => void; busy?: boolean; label: string; errorKey?: string }) {
  const { palette: p, t } = useSession();
  const L = useLayout();
  const KW = L.tablet ? 104 : 84;
  const KH = L.tablet ? 78 : 64;
  const shake = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (!errorKey || isReducedMotion()) return;
    shake.setValue(0);
    Animated.sequence(
      [10, -10, 7, -7, 3, 0].map((toValue) => Animated.timing(shake, { toValue, duration: 45, useNativeDriver: NATIVE })),
    ).start();
  }, [errorKey, shake]);

  const press = (d: string) => {
    if (busy || value.length >= PIN_MAX_LENGTH) return;
    onChange(value + d);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  const key = { width: KW, height: KH, borderRadius: 22, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ gap: L.tablet ? 28 : 20, alignItems: 'center' }}>
      <Animated.View style={[styles.dots, { transform: [{ translateX: shake }] }]} accessible accessibilityLabel={`${label} : ${value.length} chiffres saisis`}>
        {Array.from({ length: Math.max(PIN_MIN_LENGTH, value.length) }).map((_, i) => (
          <Dot key={i} on={i < value.length} color={p.primary} />
        ))}
      </Animated.View>
      <View style={[styles.grid, { width: 3 * KW + 2 * 14 }]}>
        {keys.map((k) => {
          if (k === 'del')
            return (
              <PressableScale key={k} style={key} onPress={() => onChange(value.slice(0, -1))} accessibilityRole="button" accessibilityLabel="Effacer un chiffre" pressedScale={0.9}>
                <Feather name="delete" size={26} color={p.ink} />
              </PressableScale>
            );
          if (k === 'ok') {
            const ready = value.length >= PIN_MIN_LENGTH && !busy;
            return (
              <PressableScale
                key={k}
                style={[key, { backgroundColor: ready || busy ? p.primary : p.lavender }]}
                onPress={onSubmit}
                disabled={!ready}
                accessibilityRole="button"
                accessibilityLabel={t.common.continuer}
                accessibilityState={{ disabled: !ready, busy: !!busy }}
                pressedScale={0.9}
              >
                {busy ? <ActivityIndicator color={p.onPrimary} /> : <Feather name="check" size={28} color={ready ? p.onPrimary : p.primary} />}
              </PressableScale>
            );
          }
          return (
            <PressableScale key={k} style={[key, { backgroundColor: p.surface, borderColor: p.line, borderWidth: 1 }]} onPress={() => press(k)} accessibilityRole="button" accessibilityLabel={k} pressedScale={0.9}>
              <Text style={{ fontFamily: font.bold, fontSize: L.tablet ? 30 : 26, color: p.ink }}>{k}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 14, minHeight: 20 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
});
