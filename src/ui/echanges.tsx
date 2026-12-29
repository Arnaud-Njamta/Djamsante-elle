// Pièces communes aux échanges en ligne : autrice, réactions, menu d'un texte, présence de la modération, règles.
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { basculer, REACTIONS, type AuteurEnLigne, type Presence, type PublicationEnLigne, type Reaction, type Texte } from '../community/echanges.ts';
import { fill, type Dict } from '../i18n/index.ts';
import { discussions, echanges, useAction } from '../state/compte';
import { useSession } from '../state/session';
import { Alerte } from './compte';
import { Button, Card, Pill, Txt, type IconName } from './components';
import { ActionSheet, Avatar, CheckRow, type SheetAction } from './kit';
import { PressableScale } from './motion';
import { REACTION_EMOJI, timeAgo } from './PostCard';
import { font } from './theme';

export const heure = (iso: string, lang: 'fr' | 'en') => {
  const d = new Date(iso), m = String(d.getMinutes()).padStart(2, '0');
  return lang === 'fr' ? `${d.getHours()} h${m === '00' ? '' : ` ${m}`}` : `${d.getHours()}:${m}`;
};
const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** « Aujourd'hui », « Hier » ou « 3 janvier ». */
export function jourDe(iso: string, t: Dict): string {
  const d = new Date(iso);
  const ecart = Math.round((minuit(new Date()) - minuit(d)) / 86_400_000);
  if (ecart === 0) return t.echanges.salons.aujourdhui;
  if (ecart === 1) return t.echanges.salons.hier;
  return `${d.getDate()} ${t.cycle.mois[d.getMonth()]}`;
}
export const nomDe = (a: AuteurEnLigne | null, t: Dict) => (!a ? '' : a.role === 'equipe' ? t.echanges.equipe : (a.nom ?? t.echanges.anonyme));

export function Autrice({ x, extra, size = 42 }: { x: Pick<Texte, 'auteur' | 'date' | 'modifiee' | 'mienne'>; extra?: string; size?: number }) {
  const { palette: p, t, lang } = useSession();
  const a = x.auteur;
  if (!a) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Avatar emoji={a.avatar} color={a.couleur} size={size} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: 15, color: p.ink }}>{nomDe(a, t)}</Text>
          {a.role === 'equipe' ? <Feather name="shield" size={13} color={p.teal} /> : null}
          {x.mienne ? <Text style={{ fontFamily: font.bold, fontSize: 12, color: p.primary }}>{t.echanges.toi}</Text> : null}
        </View>
        <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted }}>{[timeAgo(x.date, lang), extra, x.modifiee ? t.echanges.modifie : null].filter(Boolean).join(' · ')}</Text>
      </View>
    </View>
  );
}

/** Aucun total : on voit ses propres réactions ; l'autrice voit seulement lesquelles elle a reçues. */
export function Reactions({ x, onChange }: { x: Texte; onChange: (r: Reaction[]) => void }) {
  const { palette: p, t } = useSession();
  if (x.etat !== 'visible') return null;
  if (x.mienne) {
    if (!x.reactionsRecues?.length) return null;
    return (
      <View style={{ backgroundColor: p.lavender, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
        <Text style={{ fontFamily: font.semibold, fontSize: 13, color: p.primary }}>{fill(t.echanges.recues, { liste: x.reactionsRecues.map((r) => `${REACTION_EMOJI[r]} ${t.social.reactions[r]}`).join('  ') })}</Text>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {REACTIONS.map((r) => {
        const on = x.mesReactions.includes(r);
        return (
          <PressableScale
            key={r}
            onPress={() => onChange(basculer(x.mesReactions, r))}
            accessibilityRole="button"
            accessibilityLabel={t.social.reactions[r]}
            accessibilityState={{ selected: on }}
            pressedScale={0.9}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 11, minHeight: 40, backgroundColor: on ? p.lavender : p.paper, borderWidth: 1, borderColor: on ? p.primary : p.line }}
          >
            <Text style={{ fontSize: 16 }}>{REACTION_EMOJI[r]}</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 13, color: on ? p.primary : p.muted }}>{t.social.reactions[r]}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function PetitBouton({ icon, label, onPress, on, texte }: { icon: IconName; label: string; onPress: () => void; on?: boolean; texte?: boolean }) {
  const { palette: p } = useSession();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} hitSlop={4} pressedScale={0.9} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 44, minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}>
      <Feather name={icon} size={18} color={on ? p.primary : p.muted} />
      {texte ? <Text style={{ fontFamily: font.bold, fontSize: 13, color: p.muted }}>{label}</Text> : null}
    </PressableScale>
  );
}

/**
 * Menu d'un texte. Sur les siens : modifier, supprimer. Sur ceux des autres : signaler, ne plus voir.
 * `source` : le serveur, ou la démonstration pour les salons.
 */
export function useMenuTexte({ apres, onRepondre, onModifier, onReagir }: { apres: () => void; onRepondre?: (x: Texte) => void; onModifier: (x: Texte) => void; onReagir?: boolean }) {
  const { t } = useSession();
  const a = t.echanges.actions;
  const [cible, setCible] = useState<Texte | null>(null);
  const [question, setQuestion] = useState<{ quoi: 'supprimer' | 'bloquer'; x: Texte } | null>(null);
  const { message, lancer } = useAction(t);
  const reagir = (x: Texte, r: Reaction[]) =>
    lancer(async () => {
      await discussions.reagir(x.id, r);
      apres();
    });

  const actions: SheetAction[] = !cible
    ? []
    : [
        ...(onReagir && !cible.mienne && cible.etat === 'visible' ? REACTIONS.map((r) => ({ label: t.social.reactions[r], icon: (cible.mesReactions.includes(r) ? 'check-circle' : 'heart') as IconName, onPress: () => void reagir(cible, basculer(cible.mesReactions, r)) })) : []),
        ...(onRepondre && cible.etat === 'visible' ? [{ label: a.repondre, icon: 'corner-up-left' as const, onPress: () => onRepondre(cible) }] : []),
        ...(cible.mienne
          ? [
              { label: a.modifier, icon: 'edit-3' as const, onPress: () => onModifier(cible) },
              { label: a.supprimer, icon: 'trash-2' as const, tone: 'danger' as const, onPress: () => setQuestion({ quoi: 'supprimer', x: cible }) },
            ]
          : [
              { label: a.signaler, icon: 'flag' as const, tone: 'danger' as const, onPress: () => router.push(`/salon/signaler/${cible.id}`) },
              ...(cible.auteur?.role === 'membre' ? [{ label: a.bloquer, icon: 'eye-off' as const, onPress: () => setQuestion({ quoi: 'bloquer', x: cible }) }] : []),
            ]),
      ];
  const q = question;
  return {
    ouvrir: setCible,
    reagir,
    message,
    menu: (
      <>
        <ActionSheet visible={!!cible} actions={actions} onClose={() => setCible(null)} />
        <ActionSheet
          visible={!!q}
          title={!q ? '' : q.quoi === 'supprimer' ? a.supprimerQuestion : q.x.auteur?.anonyme ? a.bloquerAnonyme : a.bloquerQuestion}
          actions={
            !q
              ? []
              : [
                  {
                    label: q.quoi === 'supprimer' ? a.supprimer : a.bloquer,
                    icon: q.quoi === 'supprimer' ? 'trash-2' : 'eye-off',
                    tone: 'danger',
                    onPress: () =>
                      void lancer(async () => {
                        await (q.quoi === 'supprimer' ? discussions.supprimer(q.x.id) : discussions.bloquer(q.x.id));
                        apres();
                      }),
                  },
                ]
          }
          onClose={() => setQuestion(null)}
        />
      </>
    ),
  };
}

export function CarteTexte({ x, categorie, onOuvrir, onPlus, onReagir, garde, onGarder, entier }: { x: PublicationEnLigne; categorie?: string; onOuvrir?: () => void; onPlus: () => void; onReagir: (r: Reaction[]) => void; garde?: boolean; onGarder?: () => void; entier?: boolean }) {
  const { palette: p, t } = useSession();
  const e = t.echanges;
  if (x.etat === 'supprimee')
    return (
      <Card>
        <Txt variant="muted">{e.supprime}</Txt>
      </Card>
    );
  const texte = x.texte ?? '';
  return (
    <Card>
      <Autrice x={x} extra={categorie} />
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Pill label={t.social.natures[x.nature]} tone={x.nature === 'question' ? 'lavender' : x.nature === 'astuce' ? 'mint' : 'period'} />
        {x.etat !== 'visible' ? <Pill label={e.moi.etats[x.etat]} tone="period" /> : null}
      </View>
      {/* Seul le texte ouvre la page : une carte entière cliquable cacherait ses boutons aux lecteurs d'écran. */}
      <Pressable onPress={onOuvrir} disabled={!onOuvrir} accessibilityRole={onOuvrir ? 'button' : undefined} style={{ gap: 6 }}>
        {x.titre ? <Txt variant="h2">{x.titre}</Txt> : null}
        <Txt style={entier ? { fontSize: 17, lineHeight: 27 } : undefined}>{entier || texte.length < 280 ? texte : `${texte.slice(0, 260).trim()}…`}</Txt>
      </Pressable>
      <Reactions x={x} onChange={onReagir} />
      <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: p.line, paddingTop: 2 }}>
        {onOuvrir && x.etat === 'visible' ? <PetitBouton icon="message-circle" label={x.aReponses ? e.fil.voirReponses : e.fil.repondre} texte onPress={onOuvrir} /> : null}
        <View style={{ flex: 1 }} />
        {onGarder ? <PetitBouton icon="bookmark" label={garde ? t.social.actions.enregistree : t.social.actions.enregistrer} on={!!garde} onPress={onGarder} /> : null}
        <PetitBouton icon="more-horizontal" label={e.actions.autres} onPress={onPlus} />
      </View>
    </Card>
  );
}

/** Dit ce qui est vrai maintenant : présence en cours ou lecture seule. Jamais « surveillé en permanence ». */
export function BandeauPresence({ m }: { m: Presence }) {
  const { palette: p, t, lang } = useSession();
  const s = t.echanges.salons;
  const la = !!m.jusqua;
  const suivante = la ? undefined : m.prochaines[0];
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: la ? p.mint : p.caution, borderRadius: 16, padding: 12 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: la ? p.teal : p.onCaution }} />
      <Text style={{ flex: 1, fontFamily: font.semibold, fontSize: 13, lineHeight: 19, color: la ? p.onMint : p.onCaution }}>
        {m.jusqua ? fill(s.presente, { heure: heure(m.jusqua, lang) }) : s.absente}
        {suivante ? ` ${fill(s.prochaine, { quand: `${jourDe(suivante.debut, t).toLowerCase()}, ${heure(suivante.debut, lang)} – ${heure(suivante.fin, lang)}` })}` : ''}
      </Text>
    </View>
  );
}

export function Charte({ apres }: { apres: () => Promise<void> }) {
  const { t, palette: p } = useSession();
  const c = t.echanges.charte;
  const [ok, setOk] = useState(false);
  const { occupe, message, lancer } = useAction(t);
  return (
    <Card>
      <Txt variant="h2">{c.titre}</Txt>
      {c.points.map((x, i) => (
        <View key={x} style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.extrabold, color: p.primary }}>{i + 1}</Text>
          </View>
          <Txt style={{ flex: 1 }}>{x}</Txt>
        </View>
      ))}
      <CheckRow checked={ok} onChange={setOk} label={c.accepter} />
      <Alerte>{message}</Alerte>
      <Button
        label={c.bouton}
        icon="arrow-right"
        disabled={!ok}
        busy={occupe}
        onPress={() =>
          lancer(async () => {
            await echanges.accepterCharte();
            await apres();
          })
        }
      />
    </Card>
  );
}
