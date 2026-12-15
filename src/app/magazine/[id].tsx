// Lecture immersive d'un contenu du magazine : grande couverture, barre de progression, typographie éditoriale,
// encadrés pédagogiques. Partage du titre seulement (contenu éditorial public) ; enregistrement chiffré.
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Animated, Share, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { dossierOf, magazineById, MAGAZINE, type Bloc } from '../../content/magazine';
import { fill } from '../../i18n/index.ts';
import { useSaved } from '../../state/saved';
import { useSession } from '../../state/session';
import { Note, Txt, type IconName } from '../../ui/components';
import { Cover } from '../../ui/Cover';
import { Avatar } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { MagCard } from '../../ui/MagCard';
import { FadeIn, NATIVE, PressableScale } from '../../ui/motion';
import { editorial, font, type Palette } from '../../ui/theme';
import { EmptyState } from '../../ui/states';

function RoundButton({ icon, label, onPress, on }: { icon: IconName; label: string; onPress: () => void; on?: boolean }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} pressedScale={0.9} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: on ? '#FFFFFF' : '#241847B3', alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={icon} size={20} color={on ? '#5034A3' : '#FFFFFF'} />
    </PressableScale>
  );
}

function Box({ p, tone, icon, title, children }: { p: Palette; tone: 'lavender' | 'mint' | 'caution' | 'period'; icon: IconName; title: string; children: ReactNode }) {
  const map = { lavender: [p.lavender, p.primary], mint: [p.mint, p.onMint], caution: [p.caution, p.onCaution], period: [p.periodSoft, p.period] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 22, padding: 20, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Feather name={icon} size={18} color={fg} />
        <Text style={{ fontFamily: font.extrabold, fontSize: 13, letterSpacing: 1, color: fg }}>{title.toUpperCase()}</Text>
      </View>
      {children}
    </View>
  );
}

function Blocs({ blocs }: { blocs: Bloc[] }) {
  const { palette: p, t } = useSession();
  const L = useLayout();
  const m = t.social.magazine;
  const body = { fontFamily: font.regular, fontSize: Math.round(18 * L.scale), lineHeight: Math.round(30 * L.scale), color: p.ink } as const;
  const li = (x: string, i: number, color: string) => (
    <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
      <Text style={{ fontFamily: font.extrabold, fontSize: 16, color, lineHeight: 24 }}>•</Text>
      <Text style={{ flex: 1, fontFamily: font.medium, fontSize: 16, lineHeight: 24, color: p.ink }}>{x}</Text>
    </View>
  );
  return (
    <View style={{ gap: 22 }}>
      {blocs.map((b, i) => {
        switch (b.t) {
          case 'p':
            return (
              <Text key={i} style={body}>
                {b.texte}
              </Text>
            );
          case 'h':
            return (
              <Text key={i} accessibilityRole="header" style={{ fontFamily: editorial.bold, fontSize: Math.round(25 * L.scale), lineHeight: Math.round(31 * L.scale), color: p.ink, marginTop: 6 }}>
                {b.texte}
              </Text>
            );
          case 'retenir':
            return (
              <Box key={i} p={p} tone="lavender" icon="bookmark" title={m.aRetenir}>
                {b.items.map((x, j) => li(x, j, p.primary))}
              </Box>
            );
          case 'consulter':
            return (
              <Box key={i} p={p} tone="period" icon="alert-circle" title={m.consulter}>
                {b.items.map((x, j) => li(x, j, p.period))}
              </Box>
            );
          case 'bon':
            return (
              <Box key={i} p={p} tone="mint" icon="info" title={m.bonASavoir}>
                <Text style={{ fontFamily: font.medium, fontSize: 16, lineHeight: 24, color: p.ink }}>{b.texte}</Text>
              </Box>
            );
          case 'chiffres':
            return (
              <View key={i} style={{ gap: 10 }}>
                <Txt variant="eyebrow">{m.chiffres}</Txt>
                <View style={{ flexDirection: L.wide ? 'row' : 'column', gap: 12 }}>
                  {b.items.map((c, j) => (
                    <View key={j} style={{ flex: L.wide ? 1 : undefined, backgroundColor: p.surface, borderWidth: 1, borderColor: p.line, borderRadius: 22, padding: 18, gap: 4 }}>
                      <Text style={{ fontFamily: editorial.bold, fontSize: 34, color: p.primary }}>{c.valeur}</Text>
                      <Text style={{ fontFamily: font.medium, fontSize: 15, lineHeight: 22, color: p.muted }}>{c.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          case 'etapes':
            return (
              <View key={i} style={{ gap: 0 }}>
                {b.items.map((e, j) => (
                  <View key={j} style={{ flexDirection: 'row', gap: 14 }}>
                    <View style={{ alignItems: 'center' }}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontFamily: font.extrabold, fontSize: 16, color: p.onPrimary }}>{j + 1}</Text>
                      </View>
                      {j < b.items.length - 1 ? <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: p.line }} /> : null}
                    </View>
                    <View style={{ flex: 1, paddingBottom: 18, gap: 4 }}>
                      <Text style={{ fontFamily: font.extrabold, fontSize: 17, color: p.ink, marginTop: 7 }}>{e.titre}</Text>
                      <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: p.muted }}>{e.texte}</Text>
                    </View>
                  </View>
                ))}
              </View>
            );
          case 'qr':
            return (
              <View key={i} style={{ gap: 8 }}>
                <Text style={{ fontFamily: editorial.semibold, fontSize: Math.round(20 * L.scale), lineHeight: Math.round(27 * L.scale), color: p.primary }}>{b.q}</Text>
                <Text style={body}>{b.r}</Text>
              </View>
            );
          case 'citation':
            return (
              <View key={i} style={{ borderLeftWidth: 4, borderLeftColor: p.period, paddingLeft: 18, gap: 8 }}>
                <Text style={{ fontFamily: editorial.semibold, fontSize: Math.round(24 * L.scale), lineHeight: Math.round(32 * L.scale), color: p.ink }}>« {b.texte} »</Text>
                <Text style={{ fontFamily: font.bold, fontSize: 14, color: p.muted }}>{b.auteur}</Text>
              </View>
            );
        }
      })}
    </View>
  );
}

export default function Lecture() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, palette: p } = useSession();
  const L = useLayout();
  const insets = useSafeAreaInsets();
  const m = t.social.magazine;
  const saved = useSaved('magazine');
  const [msg, setMsg] = useState<string | null>(null);
  const [scrollY] = useState(() => new Animated.Value(0));
  const [total, setTotal] = useState(1);
  const item = magazineById(id ?? '');
  if (!item)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: p.paper, padding: 20 }}>
        <EmptyState emoji="📰" title={t.social.detail.introuvable} action={t.common.retour} onAction={() => router.back()} />
      </SafeAreaView>
    );
  const dossier = dossierOf(item.id);
  const next = MAGAZINE.filter((x) => x.id !== item.id && x.audience !== 'adulte' && !dossier?.items.includes(x.id)).slice(0, 2);
  const coverH = L.tablet ? 380 : 280;
  const progress = scrollY.interpolate({ inputRange: [0, Math.max(1, total)], outputRange: [0, 1], extrapolate: 'clamp' });
  const isSaved = saved.has(item.id);

  const share = async () => {
    try {
      await Share.share({ message: fill(m.partageMessage, { titre: item.titre }) });
    } catch {
      // partage annulé
    }
  };
  const save = async () => {
    if (!saved.available) return setMsg(m.verrouille);
    await saved.toggle(item.id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: p.paper }}>
      <Animated.ScrollView
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: NATIVE })}
        onContentSizeChange={(_, h) => setTotal(h - 700)}
        contentContainerStyle={{ paddingBottom: 60 }}
      >
        <Cover cover={item.cover} height={coverH + insets.top} radius={0} artSize={L.tablet ? 320 : 230} />
        <View style={{ width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: L.gutter, marginTop: -40 }}>
          <View style={{ backgroundColor: p.paper, borderRadius: 30, paddingTop: 26, gap: 16 }}>
            <FadeIn>
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <Text style={{ fontFamily: font.extrabold, fontSize: 12, letterSpacing: 1.2, color: p.primary }}>
                    {m.formats[item.format].toUpperCase()} · {m.categories[item.categorie].toUpperCase()}
                  </Text>
                </View>
                <Text accessibilityRole="header" style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 46 : 33, lineHeight: L.tablet ? 53 : 39, color: p.ink, letterSpacing: -0.4 }}>
                  {item.titre}
                </Text>
                <Text style={{ fontFamily: font.medium, fontSize: L.tablet ? 21 : 18, lineHeight: L.tablet ? 31 : 27, color: p.muted }}>{item.chapo}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: p.line, paddingVertical: 14 }}>
                  <Avatar emoji={item.auteur.role === 'pro' ? '🩺' : '💜'} color={item.auteur.role === 'pro' ? '#08796F' : '#5034A3'} size={46} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: font.extrabold, fontSize: 15, color: p.ink }}>{fill(m.par, { nom: item.auteur.nom })}</Text>
                    <Text style={{ fontFamily: font.medium, fontSize: 13, color: p.muted }}>
                      {fill(m.minutes, { n: item.minutes })} · {m.relecture}
                    </Text>
                  </View>
                </View>
              </View>
            </FadeIn>
            <Blocs blocs={item.blocs} />
            {msg ? <Note icon="lock">{msg}</Note> : null}
            <Note icon="info">{t.common.remplacePas}</Note>
            {dossier ? (
              <View style={{ gap: 10, marginTop: 10 }}>
                <Txt variant="eyebrow">{m.dansDossier}</Txt>
                <Text style={{ fontFamily: editorial.bold, fontSize: 24, color: p.ink }}>{dossier.titre}</Text>
                {dossier.items
                  .filter((x) => x !== item.id)
                  .map((x) => magazineById(x))
                  .filter((x) => !!x)
                  .map((x) => (
                    <MagCard key={x.id} item={x} layout="row" />
                  ))}
              </View>
            ) : null}
            {next.length ? (
              <View style={{ gap: 10, marginTop: 10 }}>
                <Txt variant="eyebrow">{m.aLireEnsuite}</Txt>
                {next.map((x) => (
                  <MagCard key={x.id} item={x} layout="row" />
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </Animated.ScrollView>
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 66, backgroundColor: p.paper, borderBottomWidth: 1, borderBottomColor: p.line, opacity: scrollY.interpolate({ inputRange: [coverH - 120, coverH - 40], outputRange: [0, 1], extrapolate: 'clamp' }) }}
      />
      <View style={{ position: 'absolute', top: insets.top + 10, left: L.gutter, right: L.gutter, flexDirection: 'row', justifyContent: 'space-between' }}>
        <RoundButton icon="arrow-left" label={t.common.retour} onPress={() => router.back()} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <RoundButton icon="share-2" label={m.partager} onPress={share} />
          <RoundButton icon="bookmark" label={isSaved ? m.enregistre : m.enregistrer} onPress={save} on={isSaved} />
        </View>
      </View>
      <View style={{ position: 'absolute', top: insets.top, left: 0, right: 0, height: 4 }} accessible={false}>
        <Animated.View style={{ height: 4, width: '100%', backgroundColor: p.teal, transformOrigin: 'left', transform: [{ scaleX: progress }] }} />
      </View>
    </View>
  );
}
