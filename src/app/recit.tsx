// Le récit du dernier cycle, en quatre images plein écran. Tout est calculé ici, rien n'est envoyé.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { dernierRecit } from '../domain/recit.ts';
import { fill, formatDayMonth } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { useCycle } from '../state/useCycle';
import { Button, Txt } from '../ui/components';
import type { Scene } from '../ui/CycleVivant';
import { useLayout } from '../ui/layout';
import { COULEUR_HUMEUR } from '../ui/MomentDuJour';
import { PrivateGate } from '../ui/PrivateGate';
import { EcranScene } from '../ui/SceneImmersive';
import { useNomSigne } from '../ui/SuiviNotes';
import { font } from '../ui/theme';

const BLANC = '#FFFFFF';
const DOUX = '#F1ECFF';

function Recit() {
  const { t, lang, discret } = useSession();
  const x = t.moment.recit;
  const c = useCycle();
  const L = useLayout();
  const nomSigne = useNomSigne();
  const [page, setPage] = useState(0);
  if (c.loading) return null;
  const r = dernierRecit(c);
  const quitter = () => (router.canGoBack() ? router.back() : router.replace('/accueil'));
  if (!r)
    return (
      <EcranScene scene="ensemble">
        <Txt variant="title" color={BLANC}>
          {x.carteTitre}
        </Txt>
        <Txt color={DOUX}>{x.vide}</Txt>
        <Button label={t.common.retour} kind="light" onPress={quitter} />
      </EcranScene>
    );

  const e = r.ecart;
  const pages: { scene: Scene; sur: string; titre: string; textes: string[]; jardin?: boolean }[] = [
    {
      scene: 'regles',
      sur: fill(x.dates, { debut: formatDayMonth(lang, r.debut), fin: formatDayMonth(lang, r.fin) }),
      titre: fill(x.dureeTitre, { n: r.duree }),
      textes: [x.dureeTexte, ...(r.regles === null ? [] : [r.regles === 1 ? x.reglesUn : fill(x.regles, { n: r.regles })])],
    },
    {
      scene: 'folliculaire',
      sur: x.rythmeSur,
      titre: e === null ? x.premier : e === 0 ? x.pareil : e === 1 ? x.unPlus : e === -1 ? x.unMoins : fill(e > 0 ? x.plusLong : x.plusCourt, { n: Math.abs(e) }),
      textes: [e === null ? x.premierTexte : e === 0 ? x.pareilTexte : x.ecartTexte],
    },
    {
      scene: 'ovulation',
      sur: x.joursSur,
      titre: r.notes === 0 ? x.joursVide : r.notes === 1 ? x.joursUn : fill(x.joursTitre, { n: r.notes }),
      textes: r.notes === 0 ? [x.joursVideTexte] : [...(r.bien + r.difficile ? [fill(x.joursTexte, { bien: r.bien, difficile: r.difficile })] : []), ...(r.douleurMax ? [fill(x.douleur, { n: r.douleurMax })] : [])],
      jardin: r.notes > 0,
    },
    {
      scene: 'luteale',
      sur: x.revientSur,
      titre: c.motifs.length ? x.revientTitre : x.revientAucunTitre,
      textes: c.motifs.length ? [...c.motifs.slice(0, 3).map((m) => fill(m.moment === 'avant' ? t.suivi.motifs.avant : t.suivi.motifs.debut, { signe: nomSigne(m), a: m.cyclesAvecSigne, b: m.cyclesNotes })), t.suivi.motifs.prudence] : [x.revientAucun],
    },
  ];
  const v = pages[page];
  const derniere = page === pages.length - 1;
  return (
    <EcranScene scene={v.scene}>
      <View accessible accessibilityLabel={fill(x.page, { n: page + 1, total: pages.length })} style={{ flexDirection: 'row', gap: 6 }}>
        {pages.map((_, i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= page ? BLANC : '#FFFFFF55' }} />
        ))}
      </View>
      <Txt variant="eyebrow" color={BLANC}>
        {v.sur}
      </Txt>
      <Text accessibilityRole="header" style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 58 : 42, lineHeight: L.tablet ? 64 : 48, letterSpacing: -1.4, color: BLANC }}>
        {v.titre}
      </Text>
      {v.textes.map((s) => (
        <Txt key={s} color={DOUX}>
          {s}
        </Txt>
      ))}
      {v.jardin && !discret ? (
        <View style={{ gap: 10 }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {r.jours.map((j) => (
              <View key={j.date} style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: j.regles ? '#FF7D9C' : '#FFFFFF66', backgroundColor: j.humeur ? COULEUR_HUMEUR[j.humeur] : 'transparent' }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
            {Object.entries(t.moment.humeurs).map(([k, nom]) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: COULEUR_HUMEUR[k] }} />
                <Txt variant="small" color={DOUX}>
                  {nom}
                </Txt>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <Button label={derniere ? x.fermer : x.suivant} kind="light" icon={derniere ? 'check' : 'arrow-right'} onPress={() => (derniere ? quitter() : setPage(page + 1))} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28 }}>
        {[page > 0 ? { l: x.precedent, f: () => setPage(page - 1) } : null, derniere ? { l: x.stats, f: () => router.replace('/statistiques') } : { l: t.common.fermer, f: quitter }].map((b) =>
          b ? (
            <Text key={b.l} accessibilityRole="button" onPress={b.f} style={{ fontFamily: font.bold, fontSize: 16, color: BLANC, paddingVertical: 12, paddingHorizontal: 8, textDecorationLine: 'underline' }}>
              {b.l}
            </Text>
          ) : null,
        )}
      </View>
    </EcranScene>
  );
}

export default function RecitScreen() {
  return (
    <PrivateGate>
      <Recit />
    </PrivateGate>
  );
}
