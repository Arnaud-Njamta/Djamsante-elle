// Carte d'une publication de la communauté : auteur (ou anonyme), rubrique, texte, réactions animées.
import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import type { Auteur, Publication, Reaction } from '../community/api.ts';
import { useSession } from '../state/session';
import { Card, Pill, Txt } from './components';
import { isReducedMotion, NATIVE, PressableScale } from './motion';
import { font } from './theme';

const REACTION_EMOJI: Record<Reaction, string> = { soutien: '🤗', merci: '🙏🏾', moi_aussi: '🙋🏾‍♀️' };

export function timeAgo(iso: string, lang: 'fr' | 'en') {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return lang === 'fr' ? `il y a ${Math.max(1, min)} min` : `${Math.max(1, min)} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return lang === 'fr' ? `il y a ${h} h` : `${h} h ago`;
  const d = Math.round(h / 24);
  return lang === 'fr' ? `il y a ${d} j` : `${d} d ago`;
}

export function AuthorLine({ a, date, extra }: { a: Auteur; date: string; extra?: string }) {
  const { palette: p, t, lang } = useSession();
  const c = t.communaute;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: a.couleur + '22', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: a.couleur }}>
        <Text style={{ fontSize: 20 }}>{a.avatar}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: 15, color: p.ink }}>{a.anonyme ? c.anonyme : a.nom}</Text>
          {a.role !== 'membre' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: a.role === 'admin' ? p.lavender : p.mint, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Feather name="check-circle" size={11} color={a.role === 'admin' ? p.primary : p.onMint} />
              <Text style={{ fontFamily: font.bold, fontSize: 11, color: a.role === 'admin' ? p.primary : p.onMint }}>{a.role === 'admin' ? c.admin : c.pro}</Text>
            </View>
          ) : null}
        </View>
        <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted }}>
          {timeAgo(date, lang)}
          {extra ? ` · ${extra}` : ''}
        </Text>
      </View>
    </View>
  );
}

function ReactionButton({ r, n, on, onPress }: { r: Reaction; n: number; on: boolean; onPress: () => void }) {
  const { palette: p, t } = useSession();
  const pop = useState(() => new Animated.Value(1))[0];
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (isReducedMotion()) return;
    pop.setValue(1.35);
    Animated.spring(pop, { toValue: 1, useNativeDriver: NATIVE, speed: 18, bounciness: 14 }).start();
  }, [on, pop]);
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t.communaute.reactions[r]} : ${n}`}
      accessibilityState={{ selected: on }}
      pressedScale={0.9}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 12, minHeight: 38, backgroundColor: on ? p.lavender : p.paper, borderWidth: 1, borderColor: on ? p.primary : p.line }}
    >
      <Animated.Text style={{ fontSize: 16, transform: [{ scale: pop }] }}>{REACTION_EMOJI[r]}</Animated.Text>
      <Text style={{ fontFamily: font.bold, fontSize: 13, color: on ? p.primary : p.muted }}>{n}</Text>
    </PressableScale>
  );
}

export function PostCard({ post, onOpen, onReact, full }: { post: Publication; onOpen?: () => void; onReact: (r: Reaction) => void; full?: boolean }) {
  const { palette: p, t } = useSession();
  const c = t.communaute;
  return (
    <Card onPress={onOpen} label={post.titre ?? post.texte.slice(0, 60)}>
      <AuthorLine a={post.auteur} date={post.date} />
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Pill label={c.rubriques[post.rubrique]} tone="mint" />
        {post.statut === 'en_attente' ? <Pill label={c.enAttente} tone="period" /> : null}
      </View>
      {post.titre ? <Txt variant="h2">{post.titre}</Txt> : null}
      <Txt>{full || post.texte.length < 280 ? post.texte : `${post.texte.slice(0, 260).trim()}…`}</Txt>
      {post.statut === 'publie' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
          {(['soutien', 'merci', 'moi_aussi'] as Reaction[]).map((r) => (
            <ReactionButton key={r} r={r} n={post.reactions[r]} on={post.mesReactions.includes(r)} onPress={() => onReact(r)} />
          ))}
          <View style={{ flex: 1 }} />
          {!full ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Feather name="message-circle" size={16} color={p.muted} />
              <Text style={{ fontFamily: font.bold, fontSize: 13, color: p.muted }}>{post.reponses.length}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}
