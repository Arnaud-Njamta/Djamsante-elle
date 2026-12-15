// Composants de base, dans l'esprit du prototype Canva : cartes blanches très arrondies,
// sur-titres en capitales, bandeau en dégradé violet, pastilles, encadrés menthe et ocre.
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../state/session';
import { NdopPattern } from './Illustration';
import { useLayout } from './layout';
import { FadeIn, PressableScale } from './motion';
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
  const { scale: k } = useLayout();
  const base: Record<NonNullable<TxtProps['variant']>, TextStyle> = {
    body: { fontFamily: font.regular, fontSize: Math.round(16 * k), lineHeight: Math.round(24 * k), color: p.ink },
    muted: { fontFamily: font.regular, fontSize: Math.round(15 * k), lineHeight: Math.round(23 * k), color: p.muted },
    small: { fontFamily: font.semibold, fontSize: Math.round(13 * k), lineHeight: Math.round(18 * k), color: p.muted },
    title: { fontFamily: font.extrabold, fontSize: Math.round(28 * k), lineHeight: Math.round(34 * k), letterSpacing: -1, color: p.ink },
    big: { fontFamily: font.extrabold, fontSize: Math.round(32 * k), lineHeight: Math.round(38 * k), letterSpacing: -1.2, color: p.ink },
    h2: { fontFamily: font.extrabold, fontSize: Math.round(19 * k), lineHeight: Math.round(25 * k), letterSpacing: -0.4, color: p.ink },
    h3: { fontFamily: font.bold, fontSize: Math.round(16 * k), lineHeight: Math.round(22 * k), color: p.ink },
    eyebrow: { fontFamily: font.extrabold, fontSize: Math.round(12 * k), letterSpacing: 1.4, textTransform: 'uppercase', color: p.primary },
  };
  const role = accessibilityRole ?? (variant === 'title' || variant === 'big' || variant === 'h2' ? 'header' : undefined);
  return (
    <Text style={[base[variant], color ? { color } : null, center ? { textAlign: 'center' } : null, style]} accessibilityRole={role}>
      {children}
    </Text>
  );
}

export function Screen({ children, scroll = true, header, animate = true, center }: { children: ReactNode; scroll?: boolean; header?: ReactNode; animate?: boolean; center?: boolean }) {
  const p = usePal();
  const L = useLayout();
  // Chaque bloc apparaît en fondu, l'un après l'autre (désactivé si moins d'animations est demandé).
  const items = animate
    ? Children.toArray(children).map((c, i) => (isValidElement(c) ? <FadeIn key={(c.key as string) ?? i} index={i}>{c}</FadeIn> : c))
    : children;
  const column: ViewStyle = { width: '100%', maxWidth: L.maxWidth, alignSelf: 'center', gap: space(L.tablet ? 4 : 3) };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.paper }} edges={['top', 'left', 'right']}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: center && L.tablet ? 'center' : 'flex-start', paddingHorizontal: L.gutter, paddingTop: L.tablet ? space(7) : SCREEN_PADDING, paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
          <View style={column}>{items}</View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: L.gutter, paddingVertical: SCREEN_PADDING }}>
          <View style={[column, { flex: 1 }]}>{items}</View>
        </View>
      )}
    </SafeAreaView>
  );
}

/** Barre du haut : marque, bouton d'aide, sortie rapide (espace personnel). */
export function TopBar({ onHelp, onQuickExit, onBack, backLabel }: { onHelp?: () => void; onQuickExit?: () => void; onBack?: () => void; backLabel?: string }) {
  const p = usePal();
  const { t, discret } = useSession();
  const L = useLayout();
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: p.line, backgroundColor: p.paper, paddingHorizontal: L.gutter }}>
    <View style={[styles.top, { width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' }]}>
      {onBack ? (
        <IconButton icon="arrow-left" label={backLabel ?? t.common.retour} onPress={onBack} />
      ) : (
        <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 22 : 19, letterSpacing: -0.8, color: p.primary }} accessibilityRole="header">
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
    </View>
  );
}

export function IconButton({ icon, label, onPress, tone }: { icon: IconName; label: string; onPress: () => void; tone?: 'danger' }) {
  const p = usePal();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      pressedScale={0.9}
      style={[styles.iconBtn, { backgroundColor: tone === 'danger' ? p.dangerSoft : p.surface, borderColor: tone === 'danger' ? p.dangerSoft : p.line }]}
    >
      <Feather name={icon} size={20} color={tone === 'danger' ? p.danger : p.ink} />
    </PressableScale>
  );
}

export function Card({ children, style, onPress, label, fill }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string; fill?: boolean }) {
  const p = usePal();
  const L = useLayout();
  const s = [styles.card, { backgroundColor: p.surface, borderColor: p.line, shadowColor: p.shadow, padding: space(L.tablet ? 7 : 5) }, fill ? { flex: 1 } : null, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} pressedScale={0.985} style={s} containerStyle={fill ? { flex: 1 } : undefined}>
      {children}
    </PressableScale>
  );
}

export function Hero({ eyebrow, title, text, children, art }: { eyebrow?: string; title: string; text?: string; children?: ReactNode; art?: ReactNode }) {
  const p = usePal();
  const L = useLayout();
  return (
    <LinearGradient colors={[p.heroFrom, p.heroTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { padding: space(L.tablet ? 9 : 6) }]}>
      <NdopPattern />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(4) }}>
        <View style={{ flex: 1 }}>
          {eyebrow ? <Txt variant="eyebrow" color={p.heroEyebrow}>{eyebrow}</Txt> : null}
          <Txt variant={L.tablet ? 'big' : 'title'} color={p.onHero} style={{ marginTop: space(2) }}>
            {title}
          </Txt>
          {text ? (
            <Txt color={p.onHeroMuted} style={{ marginTop: space(2) }}>
              {text}
            </Txt>
          ) : null}
        </View>
        {art ? <View>{art}</View> : null}
      </View>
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
  const L = useLayout();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      style={[
        styles.btn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : 1, minHeight: L.tablet ? 58 : TOUCH },
        kind === 'primary' ? { shadowColor: p.primary, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 } : null,
      ]}
    >
      {icon ? <Feather name={icon} size={L.tablet ? 20 : 18} color={fg} /> : null}
      <Text style={{ fontFamily: font.extrabold, fontSize: Math.round(16 * L.scale), color: fg, textAlign: 'center' }}>{busy ? '…' : label}</Text>
    </PressableScale>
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
  const L = useLayout();
  const selected = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={styles.choice} accessibilityLabel={label} accessibilityRole={multiple ? undefined : 'radiogroup'}>
      {options.map((o) => {
        const on = selected(o.value);
        return (
          <PressableScale
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityLabel={o.label}
            accessibilityState={multiple ? { checked: on } : { selected: on }}
            pressedScale={0.94}
            style={[styles.choiceBtn, { backgroundColor: on ? p.primary : p.surface, borderColor: on ? p.primary : p.line, minHeight: L.tablet ? 56 : TOUCH }]}
          >
            {on ? <Feather name="check" size={16} color={p.onPrimary} /> : null}
            <Text style={{ fontFamily: font.bold, fontSize: Math.round(15 * L.scale), color: on ? p.onPrimary : p.ink }}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function Tile({ icon, title, subtitle, onPress, tone }: { icon: IconName; title: string; subtitle: string; onPress: () => void; tone?: 'danger' }) {
  const p = usePal();
  const L = useLayout();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      pressedScale={0.96}
      containerStyle={{ flex: 1 }}
      style={[styles.tile, { backgroundColor: tone === 'danger' ? p.dangerSoft : p.surface, borderColor: tone === 'danger' ? p.dangerSoft : p.line, shadowColor: p.shadow, minHeight: L.tablet ? 150 : 118, padding: space(L.tablet ? 6 : 4) }]}
    >
      <View style={[styles.tileIcon, { backgroundColor: tone === 'danger' ? p.surface : p.lavender, width: L.tablet ? 52 : 44, height: L.tablet ? 52 : 44 }]}>
        <Feather name={icon} size={L.tablet ? 24 : 21} color={tone === 'danger' ? p.danger : p.primary} />
      </View>
      <Txt variant="h3" style={{ marginTop: space(3) }}>
        {title}
      </Txt>
      <Txt variant="small">{subtitle}</Txt>
    </PressableScale>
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
  top: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { width: TOUCH, height: TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  card: { borderWidth: 1, borderRadius: radius.card, padding: space(5), gap: space(2), shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  hero: { borderRadius: radius.hero, padding: space(6), overflow: 'hidden' },
  btn: { minHeight: TOUCH, borderRadius: radius.button, paddingHorizontal: space(4), paddingVertical: space(3), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2) },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1.5) },
  note: { flexDirection: 'row', gap: space(2), borderRadius: 16, padding: space(4) },
  choice: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  choiceBtn: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: space(1.5), borderWidth: 1, borderRadius: radius.chip, paddingHorizontal: space(4) },
  tile: { flex: 1, borderWidth: 1, borderRadius: 22, shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 1 },
  tileIcon: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: TOUCH },
});

/** Grille : une colonne sur téléphone, deux (ou plus) sur tablette. */
export function Grid({ children, cols }: { children: ReactNode; cols?: number }) {
  const L = useLayout();
  const n = cols ?? (L.wide ? 2 : 1);
  const items = Children.toArray(children).filter(Boolean);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += n) rows.push(items.slice(i, i + n));
  return (
    <View style={{ gap: space(3) }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space(3), alignItems: 'stretch' }}>
          {r.map((c, j) => (
            <View key={j} style={{ flex: 1 }}>
              {c}
            </View>
          ))}
          {r.length < n ? Array.from({ length: n - r.length }, (_, k) => <View key={`e${k}`} style={{ flex: 1 }} />) : null}
        </View>
      ))}
    </View>
  );
}

/** Bloc titré : un titre court et son contenu, dans une carte. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ flex: 1 }}>
      <Txt variant="h3">{title}</Txt>
      {children}
    </Card>
  );
}
