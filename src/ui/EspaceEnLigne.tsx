// Onglet Communauté quand un serveur d'essai est réglé : le compte, sans aucun message inventé.
import { router } from 'expo-router';
import { View } from 'react-native';
import type { MonCompte } from '../community/compteTelephone.ts';
import { ADRESSE, compte, useAction, useOuverture, useServeur } from '../state/compte';
import { useSession } from '../state/session';
import { Alerte, Echec, Pile } from './compte';
import { Button, Card, Note, Pill, Screen, TopBar, Txt } from './components';
import { Avatar, Chip } from './kit';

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
        <CompteOuvert moi={vue.compte} />
      </Pile>
    );
  };

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Txt variant="title">{t.tabs.communaute}</Txt>
      <Note tone="warning" icon="tool">
        {c.essai}
      </Note>
      {contenu()}
    </Screen>
  );
}

function CompteOuvert({ moi }: { moi: MonCompte }) {
  const { t } = useSession();
  const c = t.compte;
  const p = moi.profil;
  const modifiable = moi.droits.modifier_profil === true;
  return (
    <Pile>
      {moi.etat === 'code_a_confirmer' ? (
        <Card>
          <Txt variant="h2">{c.incomplet.titre}</Txt>
          <Txt variant="muted">{c.incomplet.texte}</Txt>
          <Button label={c.incomplet.bouton} icon="key" onPress={() => router.push('/compte/code')} />
        </Card>
      ) : (
        <Note icon="info">{moi.statut === 'suspendu' ? c.suspendu : !moi.espace ? c.sansAcces : moi.espace === 'ado' ? c.espaceAdo : c.bientot}</Note>
      )}
      {p || modifiable ? (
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
      {moi.droits.choisir_favoris === true ? <Favoris /> : null}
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
