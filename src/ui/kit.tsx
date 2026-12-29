// Composants d'interaction partagés : feuille d'actions, onglets segmentés, case à cocher, avatar illustré,
// barre d'étapes, rangée horizontale défilante.
import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../state/session';
import { Txt, type IconName } from './components';
import { useLayout } from './layout';
import { FadeIn, PressableScale } from './motion';
import { font, TOUCH } from './theme';

export type SheetAction = { label: string; icon: IconName; onPress: () => void; tone?: 'danger'; hint?: string };

/** Feuille d'actions en bas d'écran (centrée sur tablette). */
export function ActionSheet({ visible, title, actions, onClose }: { visible: boolean; title?: string; actions: SheetAction[]; onClose: () => void }) {
  const { palette: p, t } = useSession();
  const L = useLayout();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityLabel={t.social.actions.fermer} style={{ flex: 1, backgroundColor: '#14102899', justifyContent: L.tablet ? 'center' : 'flex-end', padding: L.tablet ? 24 : 0 }}>
        <Pressable
          onPress={() => {}}
          style={{ backgroundColor: p.surface, borderRadius: 28, borderBottomLeftRadius: L.tablet ? 28 : 0, borderBottomRightRadius: L.tablet ? 28 : 0, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 + insets.bottom, width: '100%', maxWidth: 520, alignSelf: 'center' }}
        >
          {!L.tablet ? <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: p.line, alignSelf: 'center', marginBottom: 12 }} /> : null}
          {title ? (
            <Txt variant="h3" style={{ marginBottom: 6 }}>
              {title}
            </Txt>
          ) : null}
          {actions.map((a) => (
            <PressableScale
              key={a.label}
              onPress={() => {
                onClose();
                a.onPress();
              }}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, borderRadius: 16, paddingHorizontal: 8 }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: a.tone === 'danger' ? p.dangerSoft : p.lavender }}>
                <Feather name={a.icon} size={18} color={a.tone === 'danger' ? p.danger : p.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 16, color: a.tone === 'danger' ? p.danger : p.ink }}>{a.label}</Text>
                {a.hint ? <Text style={{ fontFamily: font.medium, fontSize: 13, color: p.muted }}>{a.hint}</Text> : null}
              </View>
            </PressableScale>
          ))}
          <PressableScale onPress={onClose} accessibilityRole="button" style={{ minHeight: 50, alignItems: 'center', justifyContent: 'center', marginTop: 6, borderRadius: 16, backgroundColor: p.paper }}>
            <Text style={{ fontFamily: font.extrabold, fontSize: 15, color: p.ink }}>{t.social.actions.annuler}</Text>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Onglets segmentés (sous-navigation d'un écran). */
export function Segmented<T extends string>({ value, onChange, options, tone = 'primary' }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: IconName }[]; tone?: 'primary' | 'teal' }) {
  const { palette: p } = useSession();
  const L = useLayout();
  const active = tone === 'teal' ? p.teal : p.primary;
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: p.surface, borderRadius: 18, borderWidth: 1, borderColor: p.line, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <PressableScale
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            pressedScale={0.96}
            containerStyle={options.length < 4 ? { flex: 1 } : { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' }}
            style={{ minHeight: L.tablet ? 48 : 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, backgroundColor: on ? active : 'transparent', paddingHorizontal: 6 }}
          >
            {/* À quatre choix sur un téléphone, les mots passent avant les icônes. */}
            {o.icon && (L.tablet || options.length < 4) ? <Feather name={o.icon} size={15} color={on ? '#FFFFFF' : p.muted} /> : null}
            <Text numberOfLines={1} style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 15 : 13, color: on ? '#FFFFFF' : p.muted }}>
              {o.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** Case à cocher accessible, pour les consentements explicites. */
export function CheckRow({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const { palette: p } = useSession();
  return (
    <PressableScale onPress={() => onChange(!checked)} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: TOUCH, paddingVertical: 6 }}>
      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: checked ? p.primary : p.muted, backgroundColor: checked ? p.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        {checked ? <Feather name="check" size={16} color={p.onPrimary} /> : null}
      </View>
      <Text style={{ flex: 1, fontFamily: font.medium, fontSize: 15, lineHeight: 22, color: p.ink }}>{label}</Text>
    </PressableScale>
  );
}

/** Avatar illustré (jamais de photo dans l'espace 13-17 ans). */
export function Avatar({ emoji, color, size = 42, ring = true }: { emoji: string; color: string; size?: number; ring?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center', borderWidth: ring ? 2 : 0, borderColor: color }}>
      <Text style={{ fontSize: size * 0.48 }}>{emoji}</Text>
    </View>
  );
}

/** Progression par étapes (publication, envoi…). */
export function Steps({ labels, current }: { labels: string[]; current: number }) {
  const { palette: p } = useSession();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLabel={`${current + 1} / ${labels.length} · ${labels[current]}`}>
      {labels.map((l, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <View key={l} style={{ flex: 1, gap: 6 }}>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: done || on ? p.primary : p.line, opacity: done ? 0.55 : 1 }} />
            <Text style={{ fontFamily: on ? font.extrabold : font.semibold, fontSize: 12, color: on ? p.primary : p.muted }}>{l}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Rangée horizontale défilante (catégories, dossiers). Déborde jusqu'aux bords de l'écran. */
export function HScroll({ children, gap = 10 }: { children: ReactNode; gap?: number }) {
  const L = useLayout();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -L.gutter }} contentContainerStyle={{ paddingHorizontal: L.gutter, gap }}>
      {children}
    </ScrollView>
  );
}

/** Puce filtrante compacte. */
export function Chip({ label, on, onPress, emoji, color }: { label: string; on: boolean; onPress: () => void; emoji?: string; color?: string }) {
  const { palette: p } = useSession();
  const c = color ?? p.primary;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      pressedScale={0.94}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: on ? c : p.line, backgroundColor: on ? c : p.surface }}
    >
      {emoji ? <Text style={{ fontSize: 15 }}>{emoji}</Text> : null}
      <Text style={{ fontFamily: font.bold, fontSize: 14, color: on ? '#FFFFFF' : p.ink }}>{label}</Text>
    </PressableScale>
  );
}

/** Titre de section avec lien « Voir tout ». */
export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { palette: p } = useSession();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 6 }}>
      <Txt variant="h2">{title}</Txt>
      {action && onAction ? (
        <Text onPress={onAction} accessibilityRole="button" style={{ fontFamily: font.extrabold, fontSize: 14, color: p.primary, paddingVertical: 4 }}>
          {action} →
        </Text>
      ) : null}
    </View>
  );
}

export { FadeIn };
