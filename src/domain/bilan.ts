// Bilan à montrer à un professionnel de santé. Des faits comptés, sans interprétation.
// Le journal, les notes écrites et le pseudonyme n'entrent jamais ici : la fonction ne les reçoit même pas.
import { cyclesFrom, periodLength, sortPeriods, type Periode } from './cycles.ts';
import { diffDays, type CivilDate } from './dates.ts';
import { trouverMotifs, type JourNote, type Motif } from './motifs.ts';
import type { JourFlux, Symptome } from './signals.ts';

export type Bilan = {
  debut: CivilDate;
  fin: CivilDate;
  cycles: { nombre: number; median: number | null; min: number | null; max: number | null };
  regles: { debut: CivilDate; fin: CivilDate | null; enCours: boolean; duree: number | null; cycle: number | null }[];
  reglesMoyenne: number | null;
  fluxTresAbondant: number;
  douleur: { notes: number; cinq: number; sept: number; max: number | null; arret: number };
  signes: { code: Symptome; jours: number }[];
  motifs: Motif[];
};

/** Recule d'un nombre de mois en restant sur un jour existant. */
export function moisAvant(d: CivilDate, mois: number): CivilDate {
  const [y, m, j] = d.split('-').map(Number);
  const t = y * 12 + (m - 1) - mois;
  const [ny, nm] = [Math.floor(t / 12), (t % 12) + 1];
  const max = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(j, max)).padStart(2, '0')}`;
}

export function faireBilan(o: { periodes: Periode[]; ressentis: JourNote[]; flux: JourFlux[]; today: CivilDate; mois: number }): Bilan {
  const debut = moisAvant(o.today, o.mois);
  const dedans = (d: CivilDate) => d >= debut && d <= o.today;
  const periodes = sortPeriods(o.periodes);
  const cycles = cyclesFrom(periodes);
  const regles = periodes
    .filter((p) => dedans(p.date_debut))
    .map((p) => ({ debut: p.date_debut, fin: p.date_fin, enCours: !!p.en_cours && p.date_fin === null, duree: p.en_cours ? null : periodLength(p, o.today), cycle: cycles.find((c) => c.debut === p.date_debut)?.duree ?? null }));
  const durees = cycles.filter((c) => c.valide && dedans(c.debut)).map((c) => c.duree).sort((a, b) => a - b);
  const n = durees.length;
  const connues = regles.flatMap((r) => (r.duree === null ? [] : [r.duree]));
  const jours = o.ressentis.filter((r) => dedans(r.date));
  const douleurs = jours.flatMap((r) => (r.douleur == null ? [] : [r.douleur]));
  const compte = new Map<Symptome, number>();
  for (const r of jours) for (const s of new Set(r.symptomes ?? [])) compte.set(s, (compte.get(s) ?? 0) + 1);
  return {
    debut,
    fin: o.today,
    cycles: { nombre: n, median: n ? (durees[Math.floor((n - 1) / 2)] + durees[Math.ceil((n - 1) / 2)]) / 2 : null, min: durees[0] ?? null, max: durees.at(-1) ?? null },
    regles,
    reglesMoyenne: connues.length ? connues.reduce((a, b) => a + b, 0) / connues.length : null,
    fluxTresAbondant: o.flux.filter((f) => f.flux === 'tres_abondant' && dedans(f.date)).length,
    douleur: {
      notes: douleurs.length,
      cinq: douleurs.filter((d) => d >= 5).length,
      sept: douleurs.filter((d) => d >= 7).length,
      max: douleurs.length ? Math.max(...douleurs) : null,
      arret: jours.filter((r) => r.effet_activites === 'arret' || r.effet_activites === 'absence').length,
    },
    signes: [...compte].map(([code, j]) => ({ code, jours: j })).sort((a, b) => b.jours - a.jours),
    motifs: trouverMotifs(periodes.filter((p) => diffDays(debut, p.date_debut) >= 0), jours),
  };
}

const echapper = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type SectionBilan = { titre: string; lignes?: [string, string][]; tableau?: { entetes: string[]; rangs: string[][] }; texte?: string };

/** Document imprimable autonome : aucune image ni police extérieure, donc aucune connexion à l'ouverture. */
export function htmlBilan(d: { langue: string; titre: string; sousTitres: string[]; sections: SectionBilan[]; limites: string }): string {
  const e = echapper;
  const corps = d.sections
    .map((s) => {
      const lignes = s.lignes?.length ? `<table class="l">${s.lignes.map(([a, b]) => `<tr><td>${e(a)}</td><th>${e(b)}</th></tr>`).join('')}</table>` : '';
      const t = s.tableau ? `<table class="t"><thead><tr>${s.tableau.entetes.map((x) => `<th>${e(x)}</th>`).join('')}</tr></thead><tbody>${s.tableau.rangs.map((r) => `<tr>${r.map((x) => `<td>${e(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
      return `<section><h2>${e(s.titre)}</h2>${lignes}${t}${s.texte ? `<p>${e(s.texte)}</p>` : ''}</section>`;
    })
    .join('');
  return `<!DOCTYPE html><html lang="${e(d.langue)}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${e(d.titre)}</title><style>
@page{margin:18mm}body{font:11pt/1.45 -apple-system,Roboto,Helvetica,Arial,sans-serif;color:#241847;margin:0}h1{font-size:20pt;margin:0 0 4pt}h2{font-size:12.5pt;margin:16pt 0 5pt;padding-bottom:3pt;border-bottom:1.5pt solid #5034A3}
.s{color:#55506a;margin:0}section{break-inside:avoid}table{width:100%;border-collapse:collapse}td,th{padding:4pt 6pt 4pt 0;text-align:left;border-bottom:.5pt solid #ddd8e8}.l th{text-align:right;white-space:nowrap}.t th{color:#55506a;font-weight:600}footer{margin-top:18pt;font-size:9.5pt;color:#55506a}
</style></head><body><h1>${e(d.titre)}</h1>${d.sousTitres.map((x) => `<p class="s">${e(x)}</p>`).join('')}${corps}<footer>${e(d.limites)}</footer></body></html>`;
}
