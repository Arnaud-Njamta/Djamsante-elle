// Onglet Communauté quand un serveur d'essai est réglé : le fil, les salons et son espace, sans aucun message inventé.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { MonCompte } from '../community/compteTelephone.ts';
import { ADRESSE, compte, useAction, useOuverture, useServeur } from '../state/compte';
import { useSession } from '../state/session';
import { Alerte, Echec, Pile } from './compte';
import { Button, Card, Note, Pill, Screen, TopBar, Txt } from './components';
import { BandeauScene } from './SceneImmersive';
import { Charte } from './echanges';
import { FilEnLigne } from './FilEnLigne';
import { Avatar, Chip, Segmented } from './kit';
import { ListeSalons } from './ListeSalons';
import { MesTextes, Protections } from './MonEspace';
import { fill } from '../i18n/index.ts';

export function EspaceEnLigne() {
  const s = useSession();
  const { t } = s;
  const c = t.compte;
  const { vue, erreur, recharger } = useOuverture();
  const { occupe, message, lancer } = useAction(t);

  const contenu = () => {
    if (ADRESSE.mode === 'invalide') return <Alerte>{c.adresseInvalide}</Alerte>;
    if (!vue) return erreur ? <Echec erreur={erreur} recharger={recharger} /> : <Txt variant="muted">{t.social.etats.chargement}</Txt>;
    if (vue.etat === 'aucun')
      return (
        <Card>
          <Txt variant="h2">{c.aucun.titre}</Txt>
          <Txt variant="muted">{c.aucun.texte}</Txt>
          <Button label={c.aucun.creer} icon="user-plus" onPress={() => router.push('/compte/creer')} />
          <Button label={c.aucun.ancien} kind="secondary" icon="smartphone" onPress={() => router.push('/compte/rejoindre')} />
          <Button label={c.aucun.code} kind="secondary" icon="key" onPress={() => router.push('/compte/recuperer')} />
        </Card>
      );
    if (vue.etat === 'ferme')
      return (
        <Card>
          <Txt variant="h2">{c.ferme.titre}</Txt>
          <Txt variant="muted">{c.ferme.texte}</Txt>
          <Alerte>{message}</Alerte>
          <Button
            label={c.ferme.ok}
            icon="check"
            busy={occupe}
            onPress={() =>
              lancer(async () => {
                await compte.oublier();
                await recharger();
              })
            }
          />
        </Card>
      );
    return (
      <Pile>
        {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
        <CompteOuvert moi={vue.compte} recharger={recharger} />
      </Pile>
    );
  };

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <BandeauScene scene="ensemble" titre={t.echanges.titre} texte={t.echanges.accroche} />
      <Note tone="warning" icon="tool">
        {c.essai}
      </Note>
      {contenu()}
    </Screen>
  );
}

type Vue = 'fil' | 'salons' | 'moi';

function CompteOuvert({ moi, recharger }: { moi: MonCompte; recharger: () => Promise<void> }) {
  const { t } = useSession();
  const c = t.compte;
  const e = t.echanges;
  const params = useLocalSearchParams<{ vue?: Vue }>();
  const [vue, setVue] = useState<Vue>(params.vue === 'salons' || params.vue === 'moi' ? params.vue : 'fil');
  const lit = moi.droits.lire_echanges === true;
  if (moi.etat === 'code_a_confirmer')
    return (
      <Pile>
        <Card>
          <Txt variant="h2">{c.incomplet.titre}</Txt>
          <Txt variant="muted">{c.incomplet.texte}</Txt>
          <Button label={c.incomplet.bouton} icon="key" onPress={() => router.push('/compte/code')} />
        </Card>
        <MonEspace moi={moi} />
      </Pile>
    );
  if (!lit) {
    const s = moi.suspension;
    const motifs = t.social.signaler.motifs;
    return (
      <Pile>
        <Note icon="info">
          {moi.statut === 'suspendu' ? (s ? fill(e.moi.suspendu, { date: new Date(s.fin).toLocaleDateString(), motif: motifs[s.motif as keyof typeof motifs].label.toLowerCase() }) : c.suspendu) : moi.espace === 'ado' ? c.espaceAdo : c.sansAcces}
        </Note>
        <MonEspace moi={moi} />
      </Pile>
    );
  }
  if (!moi.role && !moi.profil)
    return (
      <Card>
        <Txt variant="h2">{e.profilDabord.titre}</Txt>
        <Txt variant="muted">{e.profilDabord.texte}</Txt>
        <Button label={e.profilDabord.bouton} icon="user" onPress={() => router.push('/compte/profil')} />
        <Button label={c.gestion.titre} kind="ghost" icon="settings" onPress={() => router.push('/compte')} />
      </Card>
    );
  if (!moi.role && !moi.charte) return <Charte apres={recharger} />;
  return (
    <Pile>
      {moi.role ? <Button label={e.moderation.titre} icon="shield" onPress={() => router.push('/equipe')} /> : null}
      <Segmented<Vue>
        value={vue}
        onChange={setVue}
        options={[
          { value: 'fil', label: e.onglets.fil, icon: 'message-square' },
          { value: 'salons', label: e.onglets.salons, icon: 'users' },
          { value: 'moi', label: e.onglets.moi, icon: 'user' },
        ]}
      />
      {vue === 'fil' ? <FilEnLigne equipe={!!moi.role} /> : vue === 'salons' ? <ListeSalons /> : <MonEspace moi={moi} />}
    </Pile>
  );
}

function MonEspace({ moi }: { moi: MonCompte }) {
  const { t } = useSession();
  const c = t.compte;
  const p = moi.profil;
  return (
    <Pile>
      {p || moi.droits.modifier_profil === true ? (
        <Card>
          <Txt variant="h2">{c.profil.titre}</Txt>
          {p ? (
            <Pile>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Avatar emoji={p.avatar} color={p.couleur} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt variant="h3">{p.nomAffiche ?? p.pseudonyme}</Txt>
                  <Pill label={p.public ? c.profil.visible : c.profil.prive} />
                </View>
              </View>
              {p.bio ? <Txt variant="muted">{p.bio}</Txt> : null}
            </Pile>
          ) : null}
          <Button label={p ? c.profil.modifier : c.profil.creer} kind="secondary" icon="edit-3" onPress={() => router.push('/compte/profil')} />
        </Card>
      ) : null}
      <MesTextes />
      {moi.droits.choisir_favoris === true ? <Favoris /> : null}
      {moi.role ? null : <Protections />}
      <Button label={c.gestion.titre} kind="secondary" icon="settings" onPress={() => router.push('/compte')} />
    </Pile>
  );
}

function Favoris() {
  const { t, lang } = useSession();
  const c = t.compte.favoris;
  const { vue } = useServeur(async () => {
    const [categories, favoris] = await Promise.all([compte.categories(), compte.favoris()]);
    return categories.filter((x) => favoris.includes(x.id));
  });
  return (
    <Card>
      <Txt variant="h2">{c.titre}</Txt>
      {vue?.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {vue.map((x) => (
            <Chip key={x.id} label={x.titre[lang]} emoji={x.emoji} on={false} onPress={() => router.push('/compte/favoris')} />
          ))}
        </View>
      ) : vue ? (
        <Txt variant="muted">{c.aucun}</Txt>
      ) : null}
      <Button label={c.choisir} kind="secondary" icon="heart" onPress={() => router.push('/compte/favoris')} />
    </Card>
  );
}
