import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { faireBilan, htmlBilan, type SectionBilan } from '../domain/bilan.ts';
import { ageFromBirthYear } from '../domain/profile.ts';
import { fill } from '../i18n/index.ts';
import { partagerPdf } from '../platform/documents.ts';
import { useSession } from '../state/session';
import { useCycle } from '../state/useCycle';
import { Button, Card, Note, Screen, TopBar, Txt } from '../ui/components';
import { Segmented } from '../ui/kit';
import { PrivateGate } from '../ui/PrivateGate';
import { useNomSigne } from '../ui/SuiviNotes';

function Bilan() {
  const s = useSession();
  const { t, lang, profil } = s;
  const x = t.suivi.bilan;
  const d = x.doc;
  const c = useCycle();
  const nom = useNomSigne();
  const [mois, setMois] = useState<'3' | '6' | '12'>('6');
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState(false);
  const b = useMemo(() => faireBilan({ periodes: c.periodes, ressentis: c.ressentis, flux: c.flux, today: c.today, mois: Number(mois) }), [c, mois]);
  if (!profil) return null;

  const date = (v: string) => v.split('-').reverse().join('/');
  const j = (n: number | null) => (n === null ? d.nonNote : fill(d.jours, { n: Math.round(n * 10) / 10 }));
  const contraceptions: Record<string, string> = t.questionnaire.contraceptions;
  const contraception = profil.contraception && !['aucune', 'ne_pas_dire'].includes(profil.contraception) ? contraceptions[profil.contraception] : null;
  const age = ageFromBirthYear(profil.annee_naissance, Number(c.today.slice(0, 4)));
  const sections: SectionBilan[] = [
    {
      titre: d.cycles,
      lignes: [
        [d.cyclesNotes, String(b.cycles.nombre)],
        ...(b.cycles.median !== null ? ([[d.cycleMedian, j(b.cycles.median)], [d.cycleEtendue, `${b.cycles.min} – ${j(b.cycles.max)}`]] as [string, string][]) : []),
        ...(b.reglesMoyenne !== null ? ([[d.regles, j(b.reglesMoyenne)]] as [string, string][]) : []),
        [d.fluxFort, String(b.fluxTresAbondant)],
      ],
    },
    {
      titre: d.douleurs,
      lignes: b.douleur.notes
        ? [
            [d.joursNotes, String(b.douleur.notes)],
            [d.jours5, String(b.douleur.cinq)],
            [d.jours7, String(b.douleur.sept)],
            [d.max, `${b.douleur.max} / 10`],
            [d.arret, String(b.douleur.arret)],
          ]
        : undefined,
      texte: b.douleur.notes ? undefined : d.aucun,
    },
    { titre: d.signes, lignes: b.signes.map((z) => [t.ressenti.symptomesList[z.code], j(z.jours)]), texte: b.signes.length ? undefined : d.aucun },
    ...(b.motifs.length ? [{ titre: d.motifs, texte: `${b.motifs.map((m) => fill(m.moment === 'avant' ? t.suivi.motifs.avant : t.suivi.motifs.debut, { signe: nom(m), a: m.cyclesAvecSigne, b: m.cyclesNotes })).join(' ')} ${t.suivi.motifs.prudence}` }] : []),
    {
      titre: d.dates,
      tableau: b.regles.length ? { entetes: [d.debut, d.fin, d.dureeCycle], rangs: b.regles.map((r) => [date(r.debut), r.fin ? date(r.fin) : r.enCours ? d.enCours : d.nonNote, r.cycle === null ? '—' : j(r.cycle)]) } : undefined,
      texte: b.regles.length ? undefined : d.aucun,
    },
  ];
  const creer = async () => {
    setBusy(true);
    setErreur(false);
    try {
      const sousTitres = [fill(d.periode, { debut: date(b.debut), fin: date(b.fin) }), fill(d.cree, { date: date(c.today) }), ...(age !== null ? [fill(d.age, { n: age })] : []), ...(contraception ? [fill(d.contraception, { c: contraception })] : [])];
      await partagerPdf(htmlBilan({ langue: lang, titre: d.titre, sousTitres, sections, limites: d.limites }), d.titre);
    } catch {
      setErreur(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Txt variant="title">{x.titre}</Txt>
      <Txt variant="muted">{x.sousTitre}</Txt>
      <Segmented value={mois} onChange={setMois} options={(['3', '6', '12'] as const).map((n) => ({ value: n, label: fill(x.mois, { n }) }))} />
      <Card>
        <Txt variant="eyebrow">{x.contenu}</Txt>
        <Txt variant="small">{[fill(d.periode, { debut: date(b.debut), fin: date(b.fin) }), age !== null ? fill(d.age, { n: age }) : null, contraception ? fill(d.contraception, { c: contraception }) : null].filter(Boolean).join(' · ')}</Txt>
        {sections.map((z) => (
          <Card key={z.titre} style={{ shadowOpacity: 0, elevation: 0 }}>
            <Txt variant="h3">{z.titre}</Txt>
            {z.lignes?.map(([a, v]) => (
              <Txt key={a} variant="muted">{`${a} : ${v}`}</Txt>
            ))}
            {z.tableau?.rangs.map((r) => (
              <Txt key={r[0]} variant="muted">{r.join('  ·  ')}</Txt>
            ))}
            {z.texte ? <Txt variant="muted">{z.texte}</Txt> : null}
          </Card>
        ))}
      </Card>
      <Note icon="lock">{x.jamais}</Note>
      <Note tone="warning" icon="alert-triangle">{x.attention}</Note>
      {erreur ? <Note tone="danger">{x.erreur}</Note> : null}
      <Button label={Platform.OS === 'web' ? x.web : x.creer} icon="share" onPress={creer} busy={busy} />
    </Screen>
  );
}

export default function BilanScreen() {
  return (
    <PrivateGate>
      <Bilan />
    </PrivateGate>
  );
}
