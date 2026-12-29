// Un texte du fil et ses réponses, sur un seul niveau d'imbrication.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { detecteDetresse } from '../../community/distress.ts';
import type { ReponseEnLigne, Texte } from '../../community/echanges.ts';
import { LIMITES } from '../../community/moderation.ts';
import { fill } from '../../i18n/index.ts';
import { compte, echanges, useAction, useServeur } from '../../state/compte';
import { useSaved } from '../../state/saved';
import { useSession } from '../../state/session';
import { Alerte, Echec, PageCompte, Pile } from '../../ui/compte';
import { Button, Card, Note, Pill, ToggleRow, Txt } from '../../ui/components';
import { DistressCard } from '../../ui/DistressCard';
import { Autrice, CarteTexte, nomDe, PetitBouton, Reactions, useMenuTexte } from '../../ui/echanges';
import { Input } from '../../ui/Input';
import { font, radius } from '../../ui/theme';

export default function TexteEnLigne() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, palette: p } = useSession();
  const r = t.echanges.reponses;
  const { vue, erreur, recharger } = useServeur(async () => {
    const [fil, categories, moi] = await Promise.all([echanges.publication(id), compte.categories(), compte.moi()]);
    return { ...fil, categorie: categories.find((c) => c.id === fil.publication.categorie), membre: !moi.role };
  });
  const gardes = useSaved('publication');
  const [texte, setTexte] = useState('');
  const [anonyme, setAnonyme] = useState(false);
  const [a, setA] = useState<Texte | null>(null);
  const [edite, setEdite] = useState<Texte | null>(null);
  const [retenu, setRetenu] = useState(false);
  const { occupe, message, lancer } = useAction(t);
  const menu = useMenuTexte({
    apres: () => void recharger(),
    onRepondre: (x) => (setEdite(null), setA(x.id === id ? null : x)),
    onModifier: (x) => {
      if (x.id === id) return router.push({ pathname: '/fil/ecrire', params: { id } });
      setA(null);
      setEdite(x);
      setTexte(x.texte ?? '');
    },
  });
  if (!vue) return <PageCompte>{erreur ? <Echec erreur={erreur} recharger={recharger} /> : <Txt variant="muted">{t.social.etats.chargement}</Txt>}</PageCompte>;
  const { publication: x, reponses, categorie } = vue;

  const envoyer = () =>
    lancer(async () => {
      const e = edite ? await echanges.modifier(edite.id, null, texte, edite.version) : await echanges.repondre(id, texte, anonyme, a?.id ?? null);
      setTexte('');
      setA(null);
      setEdite(null);
      setRetenu(e.etat === 'en_attente');
      await recharger();
    });
  const reponse = (m: ReponseEnLigne) => (
    <Card key={m.id} style={m.repondA ? { marginLeft: 26 } : undefined}>
      {m.etat === 'supprimee' ? (
        <Txt variant="muted">{t.echanges.supprime}</Txt>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Autrice x={m} size={36} />
            </View>
            <PetitBouton icon="more-horizontal" label={t.echanges.actions.autres} onPress={() => menu.ouvrir(m)} />
          </View>
          {m.etat !== 'visible' ? <Pill label={t.echanges.moi.etats[m.etat]} tone="period" /> : null}
          <Txt>{m.texte ?? ''}</Txt>
          <Reactions x={m} onChange={(q) => void menu.reagir(m, q)} />
        </>
      )}
    </Card>
  );
  const racines = reponses.filter((m) => !m.repondA);

  return (
    <PageCompte>
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      <CarteTexte entier x={x} categorie={categorie ? `${categorie.emoji} ${categorie.titre[lang]}` : undefined} onPlus={() => menu.ouvrir(x)} onReagir={(q) => void menu.reagir(x, q)} garde={gardes.has(x.id)} onGarder={gardes.available && x.etat === 'visible' ? () => void gardes.toggle(x.id) : undefined} />
      <Alerte>{menu.message}</Alerte>
      <Txt variant="h2">{r.titre}</Txt>
      {racines.length ? (
        racines.map((m) => (
          <Pile key={m.id}>
            {reponse(m)}
            {reponses.filter((q) => q.repondA === m.id).map(reponse)}
          </Pile>
        ))
      ) : (
        <Txt variant="muted">{r.vide}</Txt>
      )}
      {retenu ? <DistressCard /> : null}
      {retenu ? <Note icon="clock">{`${t.echanges.ecrire.retenu}. ${t.echanges.ecrire.retenuTexte}`}</Note> : null}
      {x.etat === 'visible' || edite ? (
        <Card>
          {a || edite ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Txt variant="small" style={{ flex: 1 }}>
                {edite ? t.echanges.ecrire.modifier : fill(r.a, { nom: a?.mienne ? t.echanges.toi : nomDe(a?.auteur ?? null, t) })}
              </Txt>
              <PetitBouton
                icon="x"
                label={edite ? t.echanges.salons.annuler : r.arreter}
                onPress={() => {
                  if (edite) setTexte('');
                  setA(null);
                  setEdite(null);
                }}
              />
            </View>
          ) : null}
          <Input
            value={texte}
            onChangeText={(v) => {
              setRetenu(false);
              setTexte(v.slice(0, LIMITES.reponse));
            }}
            placeholder={r.champ}
            placeholderTextColor={p.muted}
            accessibilityLabel={r.champ}
            multiline
            style={{ minHeight: 96, borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: p.ink, backgroundColor: p.paper, textAlignVertical: 'top' }}
          />
          {vue.membre && !edite ? <ToggleRow title={r.anonyme} value={anonyme} onChange={setAnonyme} /> : null}
          {detecteDetresse(texte) ? <DistressCard /> : null}
          <Alerte>{message}</Alerte>
          <Button label={edite ? t.echanges.ecrire.enregistrer : r.envoyer} icon="send" onPress={envoyer} busy={occupe} disabled={!texte.trim()} />
        </Card>
      ) : null}
      {menu.menu}
    </PageCompte>
  );
}
