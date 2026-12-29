// Ses textes en ligne et ses protections. Toujours accessible, même suspendue ou sans modération.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { MonTexte } from '../community/echanges.ts';
import { fill } from '../i18n/index.ts';
import { echanges, useAction, useServeur } from '../state/compte';
import { useSession } from '../state/session';
import { Alerte, Echec } from './compte';
import { Button, Card, Divider, Note, Pill, Txt } from './components';
import { jourDe } from './echanges';
import { Input } from './Input';
import { ActionSheet } from './kit';
import { font, radius } from './theme';

function Mien({ x, supprimer, recharger }: { x: MonTexte; supprimer: () => void; recharger: () => Promise<void> }) {
  const { t, palette: p } = useSession();
  const m = t.echanges.moi;
  const [versions, setVersions] = useState(false);
  const [recours, setRecours] = useState<string | null>(null);
  const { occupe, message, lancer } = useAction(t);
  const d = x.decision;
  const ouvrir = () => (x.salon ? router.push(`/salon/${x.salon.id}`) : router.push(`/fil/${x.fil ?? x.id}`));
  const modifier = () => (x.genre === 'publication' ? router.push({ pathname: '/fil/ecrire', params: { id: x.id } }) : ouvrir());
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <Pill label={m.genres[x.genre]} />
        {x.etat !== 'visible' ? <Pill label={m.etats[x.etat]} tone="period" /> : null}
        <Txt variant="small">{[jourDe(x.date, t), x.modifiee ? t.echanges.modifie : null, x.salon ? fill(m.dansSalon, { titre: x.salon.titre }) : null].filter(Boolean).join(' · ')}</Txt>
      </View>
      {x.titre ? <Txt variant="h3">{x.titre}</Txt> : null}
      <Txt>{x.texte ?? ''}</Txt>
      {d ? <Note tone="warning" icon="shield">{`${fill(m.motif, { motif: t.social.signaler.motifs[d.motif].label.toLowerCase() })}. ${d.issue === 'maintenir' ? m.recoursMaintenu : d.recours ? m.recoursEnvoye : m.recoursAide}`}</Note> : null}
      {d && !d.recours ? (
        recours === null ? (
          <Button label={m.recours} kind="secondary" icon="refresh-ccw" onPress={() => setRecours('')} />
        ) : (
          <>
            <Input value={recours} onChangeText={(v) => setRecours(v.slice(0, 500))} multiline placeholder={m.recoursChamp} placeholderTextColor={p.muted} accessibilityLabel={m.recoursChamp} style={{ minHeight: 90, borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 12, fontFamily: font.regular, fontSize: 16, color: p.ink, textAlignVertical: 'top' }} />
            <Alerte>{message}</Alerte>
            <Button
              label={m.recours}
              icon="send"
              busy={occupe}
              disabled={!recours.trim()}
              onPress={() =>
                lancer(async () => {
                  await echanges.recourir(x.id, recours);
                  await recharger();
                })
              }
            />
          </>
        )
      ) : null}
      {versions ? (
        <View style={{ gap: 6, borderLeftWidth: 3, borderLeftColor: p.line, paddingLeft: 10 }}>
          {x.versions.slice(1).map((v) => (
            <Txt key={v.numero} variant="muted">{`${jourDe(v.date, t)} : ${v.titre ? `${v.titre}. ` : ''}${v.texte}`}</Txt>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button label={x.genre === 'publication' ? t.echanges.actions.modifier : t.echanges.salons.ouvrir} kind="secondary" icon={x.genre === 'publication' ? 'edit-3' : 'arrow-right'} onPress={modifier} />
        <Button label={t.echanges.actions.supprimer} kind="danger" icon="trash-2" onPress={supprimer} />
        {x.versions.length > 1 ? <Button label={versions ? m.cacherVersions : m.versions} kind="ghost" onPress={() => setVersions(!versions)} /> : null}
      </View>
    </View>
  );
}

export function MesTextes() {
  const { t } = useSession();
  const m = t.echanges.moi;
  const { vue, erreur, recharger } = useServeur(() => echanges.miens());
  const [cible, setCible] = useState<string | null>(null);
  const { message, lancer } = useAction(t);
  return (
    <Card>
      <Txt variant="h2">{m.textes}</Txt>
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      <Alerte>{message}</Alerte>
      {vue && !vue.length ? <Txt variant="muted">{m.aucunTexte}</Txt> : null}
      {vue?.map((x, i) => (
        <View key={x.id} style={{ gap: 12 }}>
          {i ? <Divider /> : null}
          <Mien x={x} recharger={recharger} supprimer={() => setCible(x.id)} />
        </View>
      ))}
      <ActionSheet
        visible={!!cible}
        title={t.echanges.actions.supprimerQuestion}
        onClose={() => setCible(null)}
        actions={[
          {
            label: t.echanges.actions.supprimer,
            icon: 'trash-2',
            tone: 'danger',
            onPress: () =>
              void lancer(async () => {
                await echanges.supprimer(cible!);
                await recharger();
              }),
          },
        ]}
      />
    </Card>
  );
}

export function Protections() {
  const { t } = useSession();
  const m = t.echanges.moi;
  const { vue, recharger } = useServeur(async () => {
    const [blocages, signalements] = await Promise.all([echanges.blocages(), echanges.mesSignalements()]);
    return { blocages, signalements };
  });
  const { occupe, message, lancer } = useAction(t);
  if (!vue) return null;
  return (
    <Card>
      <Txt variant="h2">{m.protections}</Txt>
      <Txt variant="h3">{m.bloquees}</Txt>
      {vue.blocages.length ? null : <Txt variant="muted">{m.aucuneBloquee}</Txt>}
      <Alerte>{message}</Alerte>
      {vue.blocages.map((b) => (
        <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt style={{ flex: 1 }}>{b.nom ?? t.echanges.anonyme}</Txt>
          <Button
            label={m.revoir}
            kind="secondary"
            busy={occupe}
            onPress={() =>
              lancer(async () => {
                await echanges.debloquer(b.id);
                await recharger();
              })
            }
          />
        </View>
      ))}
      <Divider />
      <Txt variant="h3">{m.signalements}</Txt>
      {vue.signalements.length ? null : <Txt variant="muted">{m.aucunSignalement}</Txt>}
      {vue.signalements.map((s) => (
        <Txt key={s.id} variant="small">{`${jourDe(s.date, t)} · ${t.social.signaler.motifs[s.motif].label} · ${m.issues[s.issue ?? 'attente']}`}</Txt>
      ))}
    </Card>
  );
}
