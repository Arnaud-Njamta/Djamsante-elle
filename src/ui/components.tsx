// Composants de base, dans l'esprit du prototype Canva : cartes blanches très arrondies,
// sur-titres en capitales, bandeau en dégradé violet, pastilles, encadrés menthe et ocre.
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../state/session';
import { font, radius, SCREEN_PADDING, space, TOUCH, type Palette } from './theme';

export type IconName = ComponentProps<typeof Feather>['name'];

export function usePal(): Palette {
  return useSession().palette;
}

type TxtProps = {
  children: ReactNode;
  variant?: 'body' | 'muted' | 'title' | 'h2' | 'h3' | 'eyebrow' | 'small' | 'big';
  color?: string;
  style?: StyleProp<TextStyle>;
  center?: boolean;
  accessibilityRole?: 'header' | 'text';
};

export function Txt({ children, variant = 'body', color, style, center, accessibilityRole }: TxtProps) {
  const p = usePal();
  const base: Record<NonNullable<TxtProps['variant']>, TextStyle> = {
    body: { fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: p.ink },
    muted: { fontFamily: font.regular, fontSize: 15, lineHeight: 23, color: p.muted },
    small: { fontFamily: font.semibold, fontSize: 13, lineHeight: 18, color: p.muted },
    title: { fontFamily: font.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -1, color: p.ink },
    big: { fontFamily: font.extrabold, fontSize: 32, lineHeight: 38, letterSpacing: -1.2, color: p.ink },
    h2: { fontFamily: font.extrabold, fontSize: 19, lineHeight: 25, letterSpacing: -0.4, color: p.ink },
    h3: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, color: p.ink },
    eyebrow: { fontFamily: font.extrabold, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: p.primary },
  };
  const role = accessibilityRole ?? (variant === 'title' || variant === 'big' || variant === 'h2' ? 'header' : undefined);
  return (
    <Text style={[base[variant], color ? { color } : null, center ? { textAlign: 'center' } : null, style]} accessibilityRole={role}>
      {children}
    </Text>
  );
}

export function Screen({ children, scroll = true, header }: { children: ReactNode; scroll?: boolean; header?: ReactNode }) {
  const p = usePal();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.paper }} edges={['top', 'left', 'right']}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: SCREEN_PADDING, paddingBottom: space(12), gap: space(3) }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, padding: SCREEN_PADDING, gap: space(3) }}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/** Barre du haut : marque, bouton d'aide, sortie rapide (espace personnel). */
export function TopBar({ onHelp, onQuickExit, onBack, backLabel }: { onHelp?: () => void; onQuickExit?: () => void; onBack?: () => void; backLabel?: string }) {
  const p = usePal();
  const { t, discret } = useSession();
  return (
    <View style={[styles.top, { borderBottomColor: p.line, backgroundColor: p.paper }]}>
      {onBack ? (
        <IconButton icon="arrow-left" label={backLabel ?? t.common.retour} onPress={onBack} />
      ) : (
        <Text style={{ fontFamily: font.extrabold, fontSize: 19, letterSpacing: -0.8, color: p.primary }} accessibilityRole="header">
          {discret ? (
            t.brandDiscret
          ) : (
            <>
              DJAM<Text style={{ color: p.teal }}>SANTÉ</Text>
            </>
          )}
        </Text>
      )}
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        {onHelp ? <IconButton icon="phone-call" label={t.common.besoinAide} onPress={onHelp} tone="danger" /> : null}
        {onQuickExit ? <IconButton icon="log-out" label={t.common.sortieRapide} onPress={onQuickExit} /> : null}
      </View>
    </View>
  );
}

export function IconButton({ icon, label, onPress, tone }: { icon: IconName; label: string; onPress: () => void; tone?: 'danger' }) {
  const p = usePal();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconBtn,
        { backgroundColor: tone === 'danger' ? p.dangerSoft : p.surface, borderColor: p.line, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Feather name={icon} size={20} color={tone === 'danger' ? p.danger : p.ink} />
    </Pressable>
  );
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const p = usePal();
  const s = [styles.card, { backgroundColor: p.surface, borderColor: p.line, shadowColor: p.shadow }, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [s, { opacity: pressed ? 0.85 : 1 }]}>
      {children}
    </Pressable>
  );
}

export function Hero({ eyebrow, title, text, children }: { eyebrow?: string; title: string; text?: string; children?: ReactNode }) {
  const p = usePal();
  return (
    <LinearGradient colors={[p.heroFrom, p.heroTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
      <Text style={[styles.heroStar, { color: '#FFFFFF18' }]} importantForAccessibility="no" accessible={false}>
        ✦
      </Text>
      {eyebrow ? <Txt variant="eyebrow" color={p.heroEyebrow}>{eyebrow}</Txt> : null}
      <Txt variant="title" color={p.onHero} style={{ marginTop: space(2) }}>
        {title}
      </Txt>
      {text ? (
        <Txt color={p.onHeroMuted} style={{ marginTop: space(2) }}>
          {text}
        </Txt>
      ) : null}
      {children ? <View style={{ marginTop: space(4), gap: space(2) }}>{children}</View> : null}
    </LinearGradient>
  );
}

type BtnKind = 'primary' | 'secondary' | 'light' | 'ghost' | 'danger';
export function Button({ label, onPress, kind = 'primary', icon, disabled, busy }: { label: string; onPress: () => void; kind?: BtnKind; icon?: IconName; disabled?: boolean; busy?: boolean }) {
  const p = usePal();
  const colors: Record<BtnKind, [string, string]> = {
    primary: [p.primary, p.onPrimary],
    secondary: [p.lavender, p.primary],
    light: ['#FFFFFF', '#5034A3'],
    ghost: ['transparent', p.primary],
    danger: [p.dangerSoft, p.danger],
  };
  const [bg, fg] = colors[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}
    >
      {icon ? <Feather name={icon} size={18} color={fg} /> : null}
      <Text style={{ fontFamily: font.extrabold, fontSize: 16, color: fg, textAlign: 'center' }}>{busy ? '…' : label}</Text>
    </Pressable>
  );
}

export function Pill({ label, tone = 'lavender' }: { label: string; tone?: 'lavender' | 'mint' | 'period' }) {
  const p = usePal();
  const map = { lavender: [p.lavender, p.primary], mint: [p.mint, p.onMint], period: [p.periodSoft, p.period] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={{ fontFamily: font.extrabold, fontSize: 12, color: fg }}>{label}</Text>
    </View>
  );
}

export function Note({ children, tone = 'info', icon }: { children: ReactNode; tone?: 'info' | 'warning' | 'danger'; icon?: IconName }) {
  const p = usePal();
  const map = { info: [p.mint, p.onMint], warning: [p.caution, p.onCaution], danger: [p.dangerSoft, p.danger] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.note, { backgroundColor: bg }]}>
      {icon ? <Feather name={icon} size={18} color={fg} style={{ marginTop: 2 }} /> : null}
      <Text style={{ flex: 1, fontFamily: font.medium, fontSize: 14, lineHeight: 21, color: fg }}>{children}</Text>
    </View>
  );
}

export function Choice<T extends string>({ options, value, onChange, multiple, label }: { options: { value: T; label: string }[]; value: T | T[] | null; onChange: (v: T) => void; multiple?: boolean; label?: string }) {
  const p = usePal();
  const selected = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={styles.choice} accessibilityLabel={label} accessibilityRole={multiple ? undefined : 'radiogroup'}>
      {options.map((o) => {
        const on = selected(o.value);
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityState={multiple ? { checked: on } : { selected: on }}
            style={[styles.choiceBtn, { backgroundColor: on ? p.primary : p.surface, borderColor: on ? p.primary : p.line }]}
          >
            <Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? p.onPrimary : p.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Tile({ icon, title, subtitle, onPress, tone }: { icon: IconName; title: string; subtitle: string; onPress: () => void; tone?: 'danger' }) {
  const p = usePal();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      style={({ pressed }) => [styles.tile, { backgroundColor: tone === 'danger' ? p.dangerSoft : p.surface, borderColor: p.line, opacity: pressed ? 0.8 : 1 }]}
    >
      <Feather name={icon} size={22} color={tone === 'danger' ? p.danger : p.primary} />
      <Txt variant="h3" style={{ marginTop: space(2) }}>
        {title}
      </Txt>
      <Txt variant="small">{subtitle}</Txt>
    </Pressable>
  );
}

export function ToggleRow({ title, subtitle, value, onChange, disabled }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const p = usePal();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Txt variant="h3">{title}</Txt>
        {subtitle ? <Txt variant="small">{subtitle}</Txt> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: p.primary, false: p.line }}
        thumbColor="#FFFFFF"
        accessibilityLabel={title}
      />
    </View>
  );
}

export function Divider() {
  const p = usePal();
  return <View style={{ height: 1, backgroundColor: p.line, marginVertical: space(2) }} />;
}

const styles = StyleSheet.create({
  top: { height: 64, paddingHorizontal: SCREEN_PADDING, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1 },
  iconBtn: { width: TOUCH, height: TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  card: { borderWidth: 1, borderRadius: radius.card, padding: space(5), gap: space(2), shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  hero: { borderRadius: radius.hero, padding: space(6), overflow: 'hidden' },
  heroStar: { position: 'absolute', right: -14, top: -40, fontSize: 160 },
  btn: { minHeight: TOUCH, borderRadius: radius.button, paddingHorizontal: space(4), paddingVertical: space(3), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2) },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1.5) },
  note: { flexDirection: 'row', gap: space(2), borderRadius: 16, padding: space(4) },
  choice: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  choiceBtn: { minHeight: TOUCH, justifyContent: 'center', borderWidth: 1, borderRadius: radius.chip, paddingHorizontal: space(4) },
  tile: { flex: 1, minHeight: 104, borderWidth: 1, borderRadius: 20, padding: space(4) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: TOUCH },
});
