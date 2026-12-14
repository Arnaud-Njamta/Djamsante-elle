// Clavier du code : gros boutons dans le tiers bas de l'écran, utilisable d'une main.
import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PIN_MAX_LENGTH, PIN_MIN_LENGTH } from '../security/pin.ts';
import { useSession } from '../state/session';
import { font } from './theme';

export function PinPad({ value, onChange, onSubmit, busy, label }: { value: string; onChange: (v: string) => void; onSubmit: () => void; busy?: boolean; label: string }) {
  const { palette: p, t } = useSession();
  const press = (d: string) => {
    if (busy || value.length >= PIN_MAX_LENGTH) return;
    onChange(value + d);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  return (
    <View style={{ gap: 20, alignItems: 'center' }}>
      <View style={styles.dots} accessible accessibilityLabel={`${label} : ${value.length} chiffres saisis`}>
        {Array.from({ length: Math.max(PIN_MIN_LENGTH, value.length) }).map((_, i) => (
          <View key={i} style={[styles.dot, { borderColor: p.primary, backgroundColor: i < value.length ? p.primary : 'transparent' }]} />
        ))}
      </View>
      <View style={styles.grid}>
        {keys.map((k) => {
          if (k === 'del')
            return (
              <Pressable key={k} style={styles.key} onPress={() => onChange(value.slice(0, -1))} accessibilityRole="button" accessibilityLabel="Effacer un chiffre">
                <Feather name="delete" size={26} color={p.ink} />
              </Pressable>
            );
          if (k === 'ok') {
            const ready = value.length >= PIN_MIN_LENGTH && !busy;
            return (
              <Pressable
                key={k}
                style={[styles.key, { backgroundColor: ready ? p.primary : p.lavender }]}
                onPress={onSubmit}
                disabled={!ready}
                accessibilityRole="button"
                accessibilityLabel={t.common.continuer}
                accessibilityState={{ disabled: !ready, busy: !!busy }}
              >
                {busy ? <Text style={{ color: p.primary, fontFamily: font.extrabold, fontSize: 22 }}>…</Text> : <Feather name="check" size={28} color={ready ? p.onPrimary : p.primary} />}
              </Pressable>
            );
          }
          return (
            <Pressable key={k} style={({ pressed }) => [styles.key, { backgroundColor: pressed ? p.lavender : p.surface, borderColor: p.line, borderWidth: 1 }]} onPress={() => press(k)} accessibilityRole="button" accessibilityLabel={k}>
              <Text style={{ fontFamily: font.bold, fontSize: 26, color: p.ink }}>{k}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 14, minHeight: 20 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 3 * 84 + 2 * 14, gap: 14 },
  key: { width: 84, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
