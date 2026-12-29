// Créer ou régler un salon (responsable seulement).
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { ReglageSalon } from '../../community/echanges.ts';
import { compte, echanges, useAction, useServeur } from '../../state/compte';
import { useSession } from '../../state/session';
import { OptionList } from '../../ui/choices';
import { Alerte, Echec, PageCompte } from '../../ui/compte';
import { Button, Card, ToggleRow, Txt } from '../../ui/components';
import { Input } from '../../ui/Input';
import { Chip } from '../../ui/kit';
import { font, radius } from '../../ui/theme';

const VIDE: ReglageSalon = { categorie: '', titreFr: '', titreEn: '', descriptionFr: '', descriptionEn: '', visibilite: 'description', entree: 'libre', ouvert: true };

export default function ReglerSalon() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t, lang, palette: p } = useSession();
  const s = t.echanges.salon;
  const { vue, erreur, recharger } = useServeur(async () => {
    const [categories, salons] = await Promise.all([compte.categories(), echanges.salons()]);
    return { categories, salon: salons.salons.find((x) => x.id === id) };
  });
  const [r, setR] = useState<ReglageSalon | null>(null);
  const { occupe, message, lancer } = useAction(t);
  useEffect(() => {
    if (!vue || r) return;
    const x = vue.salon;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- une seule fois, quand le salon arrive du serveur
    setR(x ? { categorie: x.categorie, titreFr: x.titre.fr, titreEn: x.titre.en, descriptionFr: x.description.fr, descriptionEn: x.description.en, visibilite: x.visibilite, entree: x.entree, ouvert: x.ouvert } : { ...VIDE, categorie: vue.categories[0]?.id ?? '' });
  }, [vue, r]);
  const titre = id ? s.regler : s.creer;
  if (!vue || !r) return <PageCompte titre={titre}>{erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}</PageCompte>;
  const changer = (x: Partial<ReglageSalon>) => setR({ ...r, ...x });
  const champ = (cle: 'titreFr' | 'titreEn' | 'descriptionFr' | 'descriptionEn') => {
    const long = cle.startsWith('d');
    return (
      <View key={cle} style={{ gap: 6 }}>
        <Txt variant="h3">{s[cle]}</Txt>
        <Input value={r[cle]} onChangeText={(v) => changer({ [cle]: v.slice(0, long ? 280 : 60) })} multiline={long} accessibilityLabel={s[cle]} style={{ minHeight: long ? 84 : 48, borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 12, fontFamily: font.medium, fontSize: 16, color: p.ink, backgroundColor: p.paper, textAlignVertical: long ? 'top' : 'center' }} />
      </View>
    );
  };
  return (
    <PageCompte titre={titre}>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {vue.categories.map((c) => (
            <Chip key={c.id} label={c.titre[lang]} emoji={c.emoji} on={r.categorie === c.id} onPress={() => changer({ categorie: c.id })} />
          ))}
        </View>
        {(['titreFr', 'titreEn', 'descriptionFr', 'descriptionEn'] as const).map(champ)}
      </Card>
      <Card>
        <Txt variant="h3">{s.visibilite}</Txt>
        <OptionList value={r.visibilite} onChange={(v) => changer({ visibilite: v })} options={(['apercu', 'description', 'cache'] as const).map((v) => ({ value: v, ...s.visibilites[v] }))} />
        <ToggleRow title={s.entree} value={r.entree === 'libre'} onChange={(v) => changer({ entree: v ? 'libre' : 'fermee' })} />
        <ToggleRow title={s.ouvert} subtitle={s.ouvertAide} value={r.ouvert} onChange={(v) => changer({ ouvert: v })} />
      </Card>
      <Alerte>{message}</Alerte>
      <Button
        label={s.enregistrer}
        icon="check"
        busy={occupe}
        disabled={[r.titreFr, r.titreEn, r.descriptionFr, r.descriptionEn].some((x) => x.trim().length < 3)}
        onPress={() =>
          lancer(async () => {
            if (id) await echanges.reglerSalon(id, r);
            else await echanges.creerSalon(r);
            router.back();
          })
        }
      />
    </PageCompte>
  );
}
