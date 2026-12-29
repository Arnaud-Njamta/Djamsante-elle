// Écrire dans le fil, ou modifier un texte déjà en ligne. La saisie en cours reste chiffrée sur le téléphone.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { detecteDetresse } from '../../community/distress.ts';
import { NATURES, type Envoye, type Modifie, type Nature } from '../../community/echanges.ts';
import { LIMITES, screenText } from '../../community/moderation.ts';
import { compte, echanges, useAction, useServeur } from '../../state/compte';
import { useSession } from '../../state/session';
import { useDraft } from '../../state/useDraft';
import { OptionList } from '../../ui/choices';
import { Alerte, Echec, PageCompte, versCommunaute } from '../../ui/compte';
import { Button, Card, Note, Txt } from '../../ui/components';
import { DistressCard, useGarderPourMoi } from '../../ui/DistressCard';
import { DraftNotice } from '../../ui/DraftNotice';
import { Input } from '../../ui/Input';
import { Chip, HScroll } from '../../ui/kit';
import { font, radius } from '../../ui/theme';

type Saisie = { nature: Nature; categorie: string; titre: string; texte: string; anonyme: boolean };

export default function Ecrire() {
  const params = useLocalSearchParams<{ id?: string; categorie?: string }>();
  const { t, lang, palette: p } = useSession();
  const e = t.echanges.ecrire;
  const { vue, erreur, recharger } = useServeur(async () => {
    const [categories, moi, ancien] = await Promise.all([compte.categories(), compte.moi(), params.id ? echanges.publication(params.id) : null]);
    return { categories, moi, ancien: ancien?.publication ?? null };
  });
  const vide: Saisie = { nature: 'temoignage', categorie: params.categorie ?? '', titre: '', texte: '', anonyme: false };
  const [v, setV] = useState<Saisie>(vide);
  const changer = (x: Partial<Saisie>) => setV((a) => ({ ...a, ...x }));
  const [resultat, setResultat] = useState<Envoye | Modifie | null>(null);
  const { occupe, message, lancer } = useAction(t);
  const garder = useGarderPourMoi();
  const ancien = vue?.ancien ?? null;
  const [charge, setCharge] = useState(!params.id);
  useEffect(() => {
    if (!ancien || charge) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- une seule fois, quand le texte arrive du serveur
    setV({ nature: ancien.nature, categorie: ancien.categorie, titre: ancien.titre ?? '', texte: ancien.texte ?? '', anonyme: !!ancien.auteur?.anonyme });
    setCharge(true);
  }, [ancien, charge]);
  const inchange = ancien ? v.titre === (ancien.titre ?? '') && v.texte === ancien.texte : !v.texte.trim() && !v.titre.trim();
  const brouillon = useDraft<Saisie>(`fil:${params.id ?? 'nouveau'}`, v, inchange, setV, charge);

  if (resultat)
    return (
      <PageCompte titre={resultat.etat === 'visible' ? e.publie : e.retenu}>
        {resultat.detresse ? <DistressCard /> : null}
        {resultat.etat === 'en_attente' ? <Note icon="clock">{e.retenuTexte}</Note> : null}
        <Button label={t.compte.retourCommunaute} icon="check" onPress={versCommunaute} />
      </PageCompte>
    );
  if (!vue || !charge) return <PageCompte titre={params.id ? e.modifier : e.titre}>{erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}</PageCompte>;

  const categorie = vue.categories.find((c) => c.id === v.categorie)?.id ?? vue.categories[0]?.id ?? '';
  const profil = vue.moi.profil;
  const refus = v.texte.trim() ? screenText(`${v.titre}\n${v.texte}`) : null;
  const detresse = detecteDetresse(`${v.titre}\n${v.texte}`);
  const effacer = async () => {
    await brouillon.discard();
    setV(vide);
  };
  const envoyer = () =>
    lancer(async () => {
      const titre = v.titre.trim() || null;
      const r = ancien ? await echanges.modifier(ancien.id, titre, v.texte, ancien.version) : await echanges.publier({ categorie, sousTheme: null, nature: v.nature, titre, texte: v.texte, anonyme: !vue.moi.role && (v.anonyme || !profil?.public) });
      await brouillon.discard().catch(() => {});
      setResultat(r);
    });
  const champ = { borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontSize: 16, color: p.ink, backgroundColor: p.surface } as const;

  return (
    <PageCompte titre={ancien ? e.modifier : e.titre}>
      <DraftNotice visible={brouillon.retrouve} onErase={() => void effacer()} />
      <Card>
        {ancien ? null : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {NATURES.map((n) => (
                <Chip key={n} label={t.social.natures[n]} emoji={{ temoignage: '💬', question: '❓', astuce: '💡' }[n]} on={v.nature === n} onPress={() => changer({ nature: n })} />
              ))}
            </View>
            <Txt variant="h3">{e.sujet}</Txt>
            <HScroll gap={8}>
              {vue.categories.map((c) => (
                <Chip key={c.id} label={c.titre[lang]} emoji={c.emoji} on={categorie === c.id} onPress={() => changer({ categorie: c.id })} />
              ))}
            </HScroll>
          </>
        )}
        <Input value={v.titre} editable={brouillon.loaded} onChangeText={(x) => changer({ titre: x.slice(0, LIMITES.titre) })} placeholder={e.titreChamp} placeholderTextColor={p.muted} accessibilityLabel={e.titreChamp} style={[champ, { fontFamily: font.bold }]} />
        <Input
          value={v.texte}
          editable={brouillon.loaded}
          onChangeText={(x) => changer({ texte: x.slice(0, LIMITES.publication) })}
          placeholder={t.social.publier.placeholders[v.nature]}
          placeholderTextColor={p.muted}
          accessibilityLabel={e.texte}
          multiline
          style={[champ, { fontFamily: font.regular, minHeight: 180, lineHeight: 24, textAlignVertical: 'top' }]}
        />
        <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted, textAlign: 'right' }}>
          {v.texte.length} / {LIMITES.publication}
        </Text>
        {refus ? <Note tone="warning" icon="alert-triangle">{t.communaute.refus[refus]}</Note> : null}
      </Card>
      {ancien ? (
        <Note icon="edit-3">{e.version}</Note>
      ) : profil ? (
        <Card>
          <Txt variant="h3">{e.identite}</Txt>
          {profil.public ? (
            <OptionList
              value={v.anonyme ? 'anonyme' : 'profil'}
              onChange={(x) => changer({ anonyme: x === 'anonyme' })}
              options={[
                { value: 'profil', label: profil.nomAffiche ?? profil.pseudonyme, emoji: profil.avatar },
                { value: 'anonyme', label: t.echanges.anonyme, emoji: '🌙', hint: e.anonymeAide },
              ]}
            />
          ) : (
            <Note icon="eye-off">{e.privee}</Note>
          )}
          <Txt variant="small">{`${e.visible} ${e.rien}`}</Txt>
        </Card>
      ) : null}
      <Alerte>{message}</Alerte>
      {detresse ? (
        <DistressCard choix={{ envoyer: () => void envoyer(), garder: () => void garder([v.titre, v.texte].filter(Boolean).join('\n')).then(() => brouillon.discard()), effacer: () => void effacer() }} busy={occupe} />
      ) : (
        <Button label={ancien ? e.enregistrer : e.publier} icon="send" busy={occupe} disabled={!v.texte.trim() || !!refus || inchange} onPress={() => void envoyer()} />
      )}
    </PageCompte>
  );
}
