// Travail de l'équipe : textes à relire, seconds avis, présence et salons. Le serveur refuse cet écran à tout autre compte.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { ARelire, RecoursEnLigne } from '../../community/echanges.ts';
import { MOTIFS_SIGNALEMENT, type MotifSignalement } from '../../community/moderation.ts';
import { fill } from '../../i18n/index.ts';
import { compte, echanges, useAction, useServeur } from '../../state/compte';
import { useSession } from '../../state/session';
import { Alerte, Echec, PageCompte, Pile } from '../../ui/compte';
import { Button, Card, Note, Pill, Txt } from '../../ui/components';
import { Autrice, heure, jourDe } from '../../ui/echanges';
import { ActionSheet, Segmented, type SheetAction } from '../../ui/kit';
import { EmptyState } from '../../ui/states';

type Onglet = 'file' | 'recours' | 'presence' | 'salons';

export default function Equipe() {
  const { t } = useSession();
  const m = t.echanges.moderation;
  const [onglet, setOnglet] = useState<Onglet>('file');
  const { vue, erreur, recharger } = useServeur(() => compte.moi());
  const responsable = vue?.role === 'responsable';
  return (
    <PageCompte titre={m.titre}>
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      <Note icon="shield">{m.bandeau}</Note>
      <Segmented<Onglet>
        value={onglet}
        onChange={setOnglet}
        options={(['file', 'recours', 'presence', ...(responsable ? (['salons'] as const) : [])] as const).map((x) => ({ value: x, label: m.onglets[x] }))}
      />
      {!vue?.role ? null : onglet === 'file' ? <ARelireListe responsable={responsable} /> : onglet === 'recours' ? <Recours /> : onglet === 'presence' ? <Presences responsable={responsable} /> : <Salons />}
    </PageCompte>
  );
}

function ARelireListe({ responsable }: { responsable: boolean }) {
  const { t } = useSession();
  const m = t.echanges.moderation;
  const motifs = t.social.signaler.motifs;
  const { vue, erreur, recharger } = useServeur(() => echanges.aRelire());
  const [retirer, setRetirer] = useState<ARelire | null>(null);
  const [suspendre, setSuspendre] = useState<{ x: ARelire; jours: 1 | 7 | 30 | null } | null>(null);
  const { occupe, message, lancer } = useAction(t);
  const faire = (fn: () => Promise<void>) =>
    void lancer(async () => {
      try {
        await fn();
      } finally {
        await recharger(); // un texte changé entre-temps est relu dans sa version actuelle
      }
    });
  const parMotif = (icon: SheetAction['icon'], fn: (x: MotifSignalement) => void): SheetAction[] => MOTIFS_SIGNALEMENT.map((k) => ({ label: motifs[k].label, icon, onPress: () => fn(k) }));
  return (
    <Pile>
      <Alerte>{message}</Alerte>
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      {vue && !vue.length ? <EmptyState emoji="🌿" title={m.videFile} /> : null}
      {vue?.map((x) => (
        <Card key={x.id}>
          <Autrice x={{ auteur: x.auteur, date: x.date, modifiee: x.version > 1, mienne: false }} extra={x.salon ?? undefined} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {x.prioritaire ? <Pill label={m.prioritaire} tone="period" /> : null}
            {x.attention ? <Pill label={m.attentions[x.attention]} /> : null}
            {x.motifs.map((k) => (
              <Pill key={k} label={motifs[k].label} tone="mint" />
            ))}
          </View>
          <Txt variant="small">{x.etat === 'en_attente' ? m.cache : m.enLigne}</Txt>
          {x.contexte ? <Txt variant="muted">{`${m.contexte} : « ${x.contexte} »`}</Txt> : null}
          {x.versionSignalee ? (
            <>
              <Txt variant="h3">{m.signalee}</Txt>
              <Txt variant="muted">{x.versionSignalee}</Txt>
              <Txt variant="h3">{m.actuelle}</Txt>
            </>
          ) : null}
          {x.titre ? <Txt variant="h2">{x.titre}</Txt> : null}
          <Txt>{x.texte}</Txt>
          {x.attention === 'detresse' || x.motifs.includes('danger') ? <Note tone="danger" icon="life-buoy">{m.aide}</Note> : null}
          <Button label={m.laisser} kind="secondary" icon="check" busy={occupe} onPress={() => faire(() => echanges.decider(x.id, x.version, 'laisser', null))} />
          <Button label={m.retirer} kind="danger" icon="eye-off" busy={occupe} onPress={() => setRetirer(x)} />
          {responsable && x.auteur.role === 'membre' ? <Button label={m.suspendre} kind="ghost" icon="user-x" onPress={() => setSuspendre({ x, jours: null })} /> : null}
        </Card>
      ))}
      <ActionSheet visible={!!retirer} title={m.retirerMotif} actions={parMotif('eye-off', (k) => faire(() => echanges.decider(retirer!.id, retirer!.version, 'retirer', k)))} onClose={() => setRetirer(null)} />
      <ActionSheet
        key={suspendre?.jours ?? 0}
        visible={!!suspendre}
        title={suspendre?.jours ? m.retirerMotif : m.suspendreJours}
        actions={
          !suspendre
            ? []
            : suspendre.jours
              ? parMotif('user-x', (k) => faire(() => echanges.suspendre(suspendre.x.id, suspendre.jours!, k)))
              : ([[1, m.jours.un], [7, m.jours.sept], [30, m.jours.trente]] as const).map(([jours, label]) => ({ label, icon: 'clock' as const, onPress: () => setSuspendre({ x: suspendre.x, jours }) }))
        }
        onClose={() => setSuspendre(null)}
      />
    </Pile>
  );
}

function Recours() {
  const { t } = useSession();
  const m = t.echanges.moderation;
  const { vue, erreur, recharger } = useServeur(() => echanges.recours());
  const { occupe, message, lancer } = useAction(t);
  const juger = (x: RecoursEnLigne, issue: 'maintenir' | 'retablir') =>
    lancer(async () => {
      try {
        await echanges.juger(x.id, x.version, issue);
      } finally {
        await recharger();
      }
    });
  return (
    <Pile>
      <Alerte>{message}</Alerte>
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      {vue && !vue.length ? <EmptyState emoji="🌿" title={m.videRecours} /> : null}
      {vue?.map((x) => (
        <Card key={x.id}>
          <Autrice x={{ auteur: x.auteur, date: x.date, modifiee: x.version > 1, mienne: false }} />
          <Pill label={t.social.signaler.motifs[x.motif].label} tone="period" />
          {x.titre ? <Txt variant="h2">{x.titre}</Txt> : null}
          <Txt>{x.texte}</Txt>
          <Txt variant="h3">{m.recours}</Txt>
          <Txt variant="muted">{x.recours}</Txt>
          {x.aUneAutre ? (
            <Note icon="users">{m.aUneAutre}</Note>
          ) : (
            <>
              <Button label={m.retablir} kind="secondary" icon="check" busy={occupe} onPress={() => juger(x, 'retablir')} />
              <Button label={m.maintenir} kind="danger" icon="eye-off" busy={occupe} onPress={() => juger(x, 'maintenir')} />
            </>
          )}
        </Card>
      ))}
    </Pile>
  );
}

function Presences({ responsable }: { responsable: boolean }) {
  const { t, lang } = useSession();
  const m = t.echanges.moderation;
  const { vue, erreur, recharger } = useServeur(async () => {
    const [permanences, suspensions] = await Promise.all([echanges.permanences(), responsable ? echanges.suspensions() : []]);
    return { permanences, suspensions };
  });
  const { occupe, message, lancer } = useAction(t);
  const faire = (fn: () => Promise<unknown>) =>
    void lancer(async () => {
      await fn();
      await recharger();
    });
  const demain = (h: number) => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(h, 0, 0, 0);
    return d;
  };
  return (
    <Pile>
      <Card>
        <Txt variant="h2">{m.presence}</Txt>
        <Txt variant="muted">{m.presenceAide}</Txt>
        <Alerte>{message}</Alerte>
        {[1, 2, 4].map((n) => (
          <Button key={n} label={fill(m.maintenant, { n })} kind={n === 2 ? 'primary' : 'secondary'} icon="clock" busy={occupe} onPress={() => faire(() => echanges.prevoir(new Date(), new Date(Date.now() + n * 3_600_000)))} />
        ))}
        {([[12, 14], [18, 21]] as const).map(([de, a]) => (
          <Button key={de} label={fill(m.demain, { de, a })} kind="ghost" icon="calendar" busy={occupe} onPress={() => faire(() => echanges.prevoir(demain(de), demain(a)))} />
        ))}
      </Card>
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      <Card>
        {vue?.permanences.length ? null : <Txt variant="muted">{m.aucune}</Txt>}
        {vue?.permanences.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt style={{ flex: 1 }}>{`${jourDe(x.debut, t)}, ${heure(x.debut, lang)} – ${heure(x.fin, lang)} · ${x.mienne ? m.toi : m.collegue}`}</Txt>
            {x.mienne ? <Button label={m.arreter} kind="danger" busy={occupe} onPress={() => faire(() => echanges.arreter(x.id))} /> : null}
          </View>
        ))}
      </Card>
      {responsable ? (
        <Card>
          <Txt variant="h2">{m.suspensions}</Txt>
          {vue?.suspensions.length ? null : <Txt variant="muted">{m.aucuneSuspension}</Txt>}
          {vue?.suspensions.map((x) => (
            <View key={x.id} style={{ gap: 8 }}>
              <Txt>{`${t.social.signaler.motifs[x.motif].label} · ${fill(m.jusquau, { date: jourDe(x.fin, t) })}`}</Txt>
              <Button label={m.lever} kind="secondary" busy={occupe} onPress={() => faire(() => echanges.lever(x.id))} />
            </View>
          ))}
        </Card>
      ) : null}
    </Pile>
  );
}

function Salons() {
  const { t, lang } = useSession();
  const m = t.echanges.moderation;
  const { vue, erreur, recharger } = useServeur(() => echanges.salons());
  return (
    <Pile>
      <Button label={m.nouveau} icon="plus" onPress={() => router.push('/equipe/salon')} />
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      {vue?.salons.map((x) => (
        <Card key={x.id}>
          <Txt variant="h2">{`${x.emoji} ${x.titre[lang]}`}</Txt>
          <Txt variant="muted">{x.description[lang]}</Txt>
          <Button label={t.echanges.salons.ouvrir} kind="secondary" icon="message-circle" onPress={() => router.push(`/salon/${x.id}`)} />
          <Button label={m.regler} kind="ghost" icon="sliders" onPress={() => router.push({ pathname: '/equipe/salon', params: { id: x.id } })} />
        </Card>
      ))}
    </Pile>
  );
}
