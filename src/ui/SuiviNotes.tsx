// Ce que le suivi a à dire aujourd'hui : retard, oubli probable, situation, période fertile, motifs personnels.
import { View } from 'react-native';
import type { Motif } from '../domain/motifs.ts';
import type { Symptome } from '../domain/signals.ts';
import { fill, formatDayMonth } from '../i18n/index.ts';
import { useSession } from '../state/session';
import type { CycleData } from '../state/useCycle';
import { Card, Note, Txt } from './components';

export function useNomSigne() {
  const { t } = useSession();
  return (m: Motif) => t.suivi.motifs.signes[m.signe as keyof typeof t.suivi.motifs.signes] ?? t.ressenti.symptomesList[m.signe as Symptome];
}

export function SuiviNotes({ c }: { c: CycleData }) {
  const { t, lang, profil } = useSession();
  const x = t.suivi;
  const f = c.forecast;
  const ok = f?.status === 'ok' ? f : null;
  const situation = profil?.situation;
  const oubli = ok?.oublisPossibles.at(-1);
  return (
    <View style={{ gap: 10 }}>
      {situation === 'grossesse' ? <Note tone="warning" icon="alert-triangle">{x.situation.noteGrossesse}</Note> : null}
      {situation === 'apres_naissance' ? <Note icon="info">{x.situation.noteNaissance}</Note> : null}
      {situation === 'perimenopause' && ok ? <Note icon="info">{x.situation.notePerimenopause}</Note> : null}
      {ok && ok.retard > 0 ? <Note tone="warning" icon="clock">{profil?.type_profil === 'adolescente' ? x.retardTexteAdo : x.retardTexte}</Note> : null}
      {f?.status === 'aucune' && f.raison === 'trop_longtemps' ? <Note icon="info">{x.trop}</Note> : null}
      {ok?.peuFiable && !ok.retard ? <Note tone="warning" icon="info">{t.accueil.peuFiable}</Note> : null}
      {oubli ? <Note icon="help-circle">{fill(x.oubli, { n: oubli.duree })}</Note> : null}
      {c.fertile ? (
        <Card>
          <Txt variant="eyebrow">{x.fertile.titre}</Txt>
          <Txt variant="h2">{fill(x.fertile.du, { debut: formatDayMonth(lang, c.fertile.debut), fin: formatDayMonth(lang, c.fertile.fin) })}</Txt>
          <Txt variant="small">{x.fertile.avertissement}</Txt>
        </Card>
      ) : null}
    </View>
  );
}

export function Motifs({ motifs, vide = true }: { motifs: Motif[]; vide?: boolean }) {
  const { t } = useSession();
  const x = t.suivi.motifs;
  const nom = useNomSigne();
  if (!motifs.length && !vide) return null;
  return (
    <Card>
      <Txt variant="h2">{x.titre}</Txt>
      {motifs.length ? (
        <>
          <Txt variant="small">{x.sousTitre}</Txt>
          {motifs.slice(0, 4).map((m) => (
            <Txt key={m.signe + m.moment}>{fill(m.moment === 'avant' ? x.avant : x.debut, { signe: nom(m), a: m.cyclesAvecSigne, b: m.cyclesNotes })}</Txt>
          ))}
          <Txt variant="small">{x.prudence}</Txt>
        </>
      ) : (
        <Txt variant="muted">{x.vide}</Txt>
      )}
    </Card>
  );
}
