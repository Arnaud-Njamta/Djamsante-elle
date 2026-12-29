// Mesure de la prévision sur de vrais cycles, contre le calcul d'origine (docs/prevision.md).
// Usage : node outils/mesure-prevision.ts cycles.json
// cycles.json : { "<personne>": { "seqs": [[28, 29, …], …] } }. Les données ne sont pas dans le dépôt.
import { readFileSync } from 'node:fs';
import { loiProchainCycle, resumer } from '../src/domain/prevision.ts';
import { forecastNextPeriod, type Periode } from '../src/domain/cycles.ts';
import { addDays, diffDays } from '../src/domain/dates.ts';

const donnees = JSON.parse(readFileSync(process.argv[2], 'utf8')) as Record<string, { seqs: number[][] }>;
// Partage par personne, fixe : la moitié « réglage » a servi à choisir les réglages, l'autre jamais.
const empreinte = (s: string) => [...`z${s}`].reduce((x, c) => Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
type Mesure = { personne: string; n: number; ancien: number[] | null; nouveau: number[] };

for (const [nom, impair] of [['réglage', 1], ['contrôle', 0]] as const) {
  const mesures: Mesure[] = [];
  for (const [personne, { seqs }] of Object.entries(donnees)) {
    if (empreinte(personne) % 2 !== impair) continue;
    for (const s of seqs)
      for (let i = 0; i < s.length; i++) {
        const vrai = s[i];
        if (vrai < 15 || vrai > 90) continue;
        const passe = s.slice(Math.max(0, i - 12), i).filter((d) => d >= 15 && d <= 90);
        const r = resumer(loiProchainCycle(passe));
        const note = (c: number, a: number, b: number) => [Math.abs(vrai - c), +(vrai >= a && vrai <= b), b - a + 1, +(Math.abs(vrai - c) <= 2)];
        let ancien: number[] | null = null;
        if (passe.length >= 2) {
          const p: Periode[] = [{ date_debut: '2001-01-01', date_fin: null }];
          for (const d of passe) p.push({ date_debut: addDays(p.at(-1)!.date_debut, d), date_fin: null });
          const f = forecastNextPeriod(p, 'adulte');
          const j = (x: string) => diffDays(p.at(-1)!.date_debut, x);
          if (f.status === 'ok') ancien = note(j(f.centre), j(f.debut), j(f.fin));
        }
        mesures.push({ personne, n: passe.length, ancien, nouveau: note(r.centre, r.de, r.a) });
      }
  }
  for (const [a, b] of [[0, 0], [1, 1], [2, 3], [4, 12], [2, 12]]) {
    const m = mesures.filter((x) => x.n >= a && x.n <= b);
    const ligne = (xs: number[][]) => (xs.length ? `écart ${moyenne(xs.map((x) => x[0])).toFixed(2)} j, à 2 j près ${(100 * moyenne(xs.map((x) => x[3]))).toFixed(0)} %, dans la fourchette ${(100 * moyenne(xs.map((x) => x[1]))).toFixed(0)} %, largeur ${moyenne(xs.map((x) => x[2])).toFixed(1)} j` : '—');
    console.log(`${nom} · ${a}-${b} cycles notés · ${m.length} prévisions\n   origine : ${ligne(m.flatMap((x) => (x.ancien ? [x.ancien] : [])))}\n   nouveau : ${ligne(m.map((x) => x.nouveau))}`);
    if (a < 2) continue;
    // Intervalle à 95 % de la différence d'écart moyen, en retirant des personnes au hasard (et non des cycles).
    const par = new Map<string, number[]>();
    for (const x of m) if (x.ancien) par.set(x.personne, [...(par.get(x.personne) ?? []), x.nouveau[0] - x.ancien[0]]);
    const gens = [...par.values()];
    let graine = 7;
    const alea = () => (graine = Math.imul(graine, 48271) >>> 0) / 2 ** 32;
    const tirages = Array.from({ length: 2000 }, () => moyenne(Array.from({ length: gens.length }, () => gens[Math.floor(alea() * gens.length)]).flat())).sort((x, y) => x - y);
    console.log(`   différence : ${moyenne(gens.flat()).toFixed(2)} j [${tirages[50].toFixed(2)} ; ${tirages[1950].toFixed(2)}]`);
  }
}
