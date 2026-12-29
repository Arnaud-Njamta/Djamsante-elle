// Carte d'une voix de la communauté. Aucun compteur de popularité : on voit seulement ses propres réactions.
import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Animated, Text, View } from 'react-native';
import { cercleById, REACTIONS, type Auteur, type Publication, type Reaction } from '../community/api.ts';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Card, Pill, Txt, type IconName } from './components';
import { Avatar } from './kit';
import { useLayout } from './layout';
import { isReducedMotion, NATIVE, PressableScale } from './motion';
import { font } from './theme';

export const REACTION_EMOJI: Record<Reaction, string> = { soutien: '🤗', merci: '🙏🏾', moi_aussi: '🙋🏾‍♀️' };

export function timeAgo(iso: string, lang: 'fr' | 'en') {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return lang === 'fr' ? `il y a ${Math.max(1, min)} min` : `${Math.max(1, min)} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return lang === 'fr' ? `il y a ${h} h` : `${h} h ago`;
  const d = Math.round(h / 24);
  return lang === 'fr' ? `il y a ${d} j` : `${d} d ago`;
}

export function RoleBadge({ role }: { role: Auteur['role'] }) {
  const { palette: p, t } = useSession();
  if (role === 'membre') return null;
  const admin = role === 'admin';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: admin ? p.lavender : p.mint, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Feather name="check-circle" size={11} color={admin ? p.primary : p.onMint} />
      <Text style={{ fontFamily: font.bold, fontSize: 11, color: admin ? p.primary : p.onMint }}>{admin ? t.communaute.admin : t.communaute.pro}</Text>
    </View>
  );
}

export function AuthorLine({ a, date, extra, size = 42 }: { a: Auteur; date: string; extra?: string; size?: number }) {
  const { palette: p, t, lang } = useSession();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Avatar emoji={a.avatar} color={a.couleur} size={size} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: 15, color: p.ink }}>{a.anonyme ? t.communaute.anonyme : a.nom}</Text>
          <RoleBadge role={a.role} />
        </View>
        <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted }}>
          {timeAgo(date, lang)}
          {extra ? ` · ${extra}` : ''}
        </Text>
      </View>
    </View>
  );
}

function ReactionButton({ r, on, onPress, compact }: { r: Reaction; on: boolean; onPress: () => void; compact: boolean }) {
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
  const label = t.social.reactions[r];
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      pressedScale={0.9}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: compact ? 10 : 12, minHeight: 38, backgroundColor: on ? p.lavender : p.paper, borderWidth: 1, borderColor: on ? p.primary : p.line }}
    >
      <Animated.Text style={{ fontSize: 16, transform: [{ scale: pop }] }}>{REACTION_EMOJI[r]}</Animated.Text>
      <Text style={{ fontFamily: font.bold, fontSize: 13, color: on ? p.primary : p.muted }}>{label}</Text>
    </PressableScale>
  );
}

function IconAction({ icon, label, onPress, on, text }: { icon: IconName; label: string; onPress: () => void; on?: boolean; text?: string }) {
  const { palette: p } = useSession();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} hitSlop={6} pressedScale={0.88} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 40, minHeight: 40, justifyContent: 'center', paddingHorizontal: 6 }}>
      <Feather name={icon} size={18} color={on ? p.primary : p.muted} />
      {text ? <Text style={{ fontFamily: font.bold, fontSize: 13, color: p.muted }}>{text}</Text> : null}
    </PressableScale>
  );
}

export type PostCardProps = {
  post: Publication;
  onOpen?: () => void;
  onReact?: (r: Reaction) => void;
  onMore?: () => void;
  saved?: boolean;
  onSave?: () => void;
  full?: boolean;
  /** Aperçu avant publication : pas d'action. */
  preview?: boolean;
};

export function PostCard({ post, onOpen, onReact, onMore, saved, onSave, full, preview }: PostCardProps) {
  const { palette: p, t } = useSession();
  const L = useLayout();
  const s = t.social;
  const cercle = cercleById(post.cercle);
  const nbRep = post.reponses.filter((r) => r.statut === 'publie').length;
  const live = post.statut === 'publie' && !preview;
  return (
    <Card>
      <AuthorLine a={post.auteur} date={post.date} extra={cercle ? `${cercle.emoji} ${s.cercles[cercle.id].titre}` : undefined} />
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Pill label={s.natures[post.nature]} tone={post.nature === 'question' ? 'lavender' : post.nature === 'astuce' ? 'mint' : 'period'} />
        {post.mienne && post.statut !== 'publie' ? <Pill label={s.statuts[post.statut]} tone={post.statut === 'en_attente' ? 'lavender' : 'period'} /> : null}
        {post.demo && !post.mienne ? <Pill label={t.actualites.exemple} /> : null}
      </View>
      {/* Seul le texte ouvre la page : une carte entière cliquable cacherait ses boutons aux lecteurs d'écran. */}
      <Pressable onPress={onOpen} disabled={!onOpen} accessibilityRole={onOpen ? 'button' : undefined} style={{ gap: 6 }}>
        {post.titre ? <Txt variant="h2">{post.titre}</Txt> : null}
        <Txt style={full ? { fontSize: Math.round(17 * L.scale), lineHeight: Math.round(27 * L.scale) } : undefined}>{full || post.texte.length < 280 ? post.texte : `${post.texte.slice(0, 260).trim()}…`}</Txt>
      </Pressable>
      {post.motif && post.mienne ? <Txt variant="small" color={p.period}>{fill(s.motifEquipe, { motif: post.motif })}</Txt> : null}
      {post.mienne && post.soutenue && !post.demo ? (
        <View style={{ backgroundColor: p.lavender, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 13, color: p.primary }}>{s.soutenue}</Text>
        </View>
      ) : null}
      {live ? (
        <>
          {onReact ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {REACTIONS.map((r) => (
                <ReactionButton key={r} r={r} on={post.mesReactions.includes(r)} onPress={() => onReact(r)} compact={!L.wide} />
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: p.line, marginTop: 4, paddingTop: 4 }}>
            {!full ? <IconAction icon="message-circle" label={s.actions.repondre} onPress={onOpen ?? (() => {})} text={nbRep === 1 ? s.reponse1 : nbRep ? fill(s.reponsesN, { n: nbRep }) : s.actions.repondre} /> : null}
            <View style={{ flex: 1 }} />
            {onSave ? <IconAction icon="bookmark" label={saved ? s.actions.enregistree : s.actions.enregistrer} onPress={onSave} on={!!saved} /> : null}
            {onMore ? <IconAction icon="more-horizontal" label={s.actions.plus} onPress={onMore} /> : null}
          </View>
        </>
      ) : post.mienne && onMore && !preview ? (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <IconAction icon="more-horizontal" label={s.actions.plus} onPress={onMore} />
        </View>
      ) : null}
    </Card>
  );
}
