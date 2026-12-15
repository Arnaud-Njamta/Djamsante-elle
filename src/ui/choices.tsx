// Deux styles de réponse pour le questionnaire adaptatif (M15) :
// cartes ludiques avec emoji pour les moins de 18 ans, liste sobre avec descriptions pour les adultes.
import { Feather } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { useSession } from '../state/session';
import { Grid } from './components';
import { useLayout } from './layout';
import { PressableScale } from './motion';
import { font } from './theme';

export type Opt<T extends string> = { value: T; label: string; emoji?: string; hint?: string };

/** Cartes à toucher, grandes et colorées (moins de 18 ans). */
export function CardChoice<T extends string>({ options, value, onChange, multiple, cols }: { options: Opt<T>[]; value: T | T[] | null; onChange: (v: T) => void; multiple?: boolean; cols?: number }) {
  const { palette: p } = useSession();
  const L = useLayout();
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <Grid cols={cols ?? (L.wide ? Math.min(4, options.length) : 2)}>
      {options.map((o) => {
        const sel = on(o.value);
        return (
          <PressableScale
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityLabel={o.label}
            accessibilityState={multiple ? { checked: sel } : { selected: sel }}
            pressedScale={0.94}
            containerStyle={{ flex: 1 }}
            style={{
              flex: 1,
              minHeight: L.tablet ? 150 : 120,
              borderRadius: 24,
              borderWidth: 2,
              borderColor: sel ? p.primary : 'transparent',
              backgroundColor: sel ? p.lavender : p.surface,
              alignItems: 'center',
              justifyContent: 'center',
              padding: 14,
              gap: 8,
              shadowColor: p.shadow,
              shadowOpacity: sel ? 0.14 : 0.06,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 6 },
              elevation: sel ? 3 : 1,
            }}
          >
            {o.emoji ? <Text style={{ fontSize: L.tablet ? 44 : 36 }} accessible={false}>{o.emoji}</Text> : null}
            <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 18 : 16, color: sel ? p.primary : p.ink, textAlign: 'center' }}>{o.label}</Text>
            {sel ? (
              <View style={{ position: 'absolute', top: 10, right: 10, width: 24, height: 24, borderRadius: 12, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Feather name="check" size={15} color={p.onPrimary} />
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </Grid>
  );
}

/** Liste de réponses pleine largeur, avec indication facultative (adultes). */
export function OptionList<T extends string>({ options, value, onChange, multiple }: { options: Opt<T>[]; value: T | T[] | null; onChange: (v: T) => void; multiple?: boolean }) {
  const { palette: p } = useSession();
  const L = useLayout();
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={{ borderRadius: 20, borderWidth: 1, borderColor: p.line, backgroundColor: p.surface, overflow: 'hidden' }}>
      {options.map((o, i) => {
        const sel = on(o.value);
        return (
          <PressableScale
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityLabel={o.hint ? `${o.label}. ${o.hint}` : o.label}
            accessibilityState={multiple ? { checked: sel } : { selected: sel }}
            pressedScale={0.99}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              minHeight: L.tablet ? 64 : 56,
              paddingHorizontal: 18,
              paddingVertical: 12,
              backgroundColor: sel ? p.lavender : 'transparent',
              borderTopWidth: i ? 1 : 0,
              borderTopColor: p.line,
            }}
          >
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: multiple ? 6 : 11,
                borderWidth: 2,
                borderColor: sel ? p.primary : p.muted,
                backgroundColor: sel ? p.primary : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {sel ? <Feather name="check" size={13} color={p.onPrimary} /> : null}
            </View>
            {o.emoji ? <Text style={{ fontSize: 22 }}>{o.emoji}</Text> : null}
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.bold, fontSize: Math.round(16 * L.scale), color: p.ink }}>{o.label}</Text>
              {o.hint ? <Text style={{ fontFamily: font.regular, fontSize: 14, color: p.muted, marginTop: 2 }}>{o.hint}</Text> : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** Nombre à régler avec − et +, et « Je ne sais pas ». */
export function Stepper({ value, onChange, min, max, unit, unknownLabel, initial }: { value: number | null; onChange: (v: number | null) => void; min: number; max: number; unit: (n: number) => string; unknownLabel: string; initial: number }) {
  const { palette: p } = useSession();
  const L = useLayout();
  const shown = value ?? initial;
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  const btn = { width: L.tablet ? 64 : 56, height: L.tablet ? 64 : 56, borderRadius: 32, backgroundColor: p.lavender, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ gap: 14, alignItems: 'center' }}>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: L.tablet ? 40 : 24 }}
        accessible
        accessibilityRole="adjustable"
        accessibilityValue={{ text: value == null ? unknownLabel : unit(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => set(shown + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      >
        <PressableScale onPress={() => set(shown - 1)} style={btn} pressedScale={0.85} accessibilityLabel="−">
          <Feather name="minus" size={24} color={p.primary} />
        </PressableScale>
        <View style={{ alignItems: 'center', minWidth: 130 }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 76 : 60, lineHeight: L.tablet ? 84 : 68, letterSpacing: -2.5, color: value == null ? p.line : p.primary }}>{shown}</Text>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: p.muted }}>{value == null ? unknownLabel : unit(value)}</Text>
        </View>
        <PressableScale onPress={() => set(shown + 1)} style={btn} pressedScale={0.85} accessibilityLabel="+">
          <Feather name="plus" size={24} color={p.primary} />
        </PressableScale>
      </View>
      <PressableScale
        onPress={() => onChange(null)}
        accessibilityRole="radio"
        accessibilityState={{ selected: value == null }}
        style={{ paddingHorizontal: 18, minHeight: 44, borderRadius: 999, justifyContent: 'center', borderWidth: 1, borderColor: value == null ? p.primary : p.line, backgroundColor: value == null ? p.lavender : p.surface }}
      >
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: value == null ? p.primary : p.ink }}>{unknownLabel}</Text>
      </PressableScale>
    </View>
  );
}
