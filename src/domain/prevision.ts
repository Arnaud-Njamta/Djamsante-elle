// Prévision adaptative des prochaines règles. Tout est calculé sur le téléphone.
//
// Le modèle part de ce qui est courant (cycle de 28 à 29 jours, longue traîne vers les cycles longs), puis
// apprend le rythme de la personne : chaque cycle noté resserre ou déplace la prévision, les plus récents
// comptent davantage, et un cycle exceptionnel pèse peu. Chaque jour sans règles met la prévision à jour.
//
// Réglages appris sur 281 personnes, mesurés sur 300 autres (voir docs/prevision.md). Ce n'est ni un
// diagnostic, ni une contraception. Le calcul d'origine reste dans cycles.ts et sert de référence.
import { cyclesFrom, CYCLE_MAX, CYCLE_MIN, CYCLES_RETENUS, ongoingPeriod, sortPeriods, type Cycle, type Periode } from './cycles.ts';
import { addDays, diffDays, type CivilDate } from './dates.ts';
import type { TypeProfil } from './profile.ts';

export const SITUATIONS = ['aucune', 'grossesse', 'apres_naissance', 'perimenopause'] as const;
export type Situation = (typeof SITUATIONS)[number];

export type Prevision =
  | { status: 'aucune'; raison: 'pas_assez_de_cycles' | 'trop_longtemps' | 'suspendue'; cyclesValides: number; cyclesExclus: Cycle[] }
  | {
      status: 'ok';
      debut: CivilDate;
      fin: CivilDate;
      centre: CivilDate;
      /** Durée de cycle la plus probable, avant de tenir compte d'un éventuel retard. */
      moyenne: number;
      cyclesUtilises: number;
      cyclesExclus: Cycle[];
      /** Cycles environ deux fois trop longs : un début de règles a sans doute été oublié. */
      oublisPossibles: Cycle[];
      peuFiable: boolean;
      /** Moins de deux cycles notés : la prévision repose surtout sur la durée déclarée. */
      provisoire: boolean;
      /** Jours écoulés depuis la fin de la fourchette initiale ; 0 si elle n'est pas dépassée. */
      retard: number;
    };

const REGLAGES = { m0: 28.375, s0: 2.9, nu0: 2, sg: 1.55, lsg: 0.4, link: 0.17, nu: 3, skew: 1.29, eps: 0.0015, decay: 0.875 };
/** Part des cas que la fourchette vise à couvrir. */
export const CONFIANCE = 0.75;
const CYCLES_MAX = 12;
const N = CYCLE_MAX - CYCLE_MIN + 1;
const ECARTS = [0.8, 1.1, 1.5, 2.1, 2.9, 4, 5.6, 8];

type Modele = { logs: Float64Array[]; probas: Float64Array[]; prior: Float64Array };
const cache = new Map<number, Modele>();

const cloche = (z: number, nu: number) => Math.pow(1 + (z * z) / nu, -(nu + 1) / 2);

/** « elargi » : variabilité attendue plus forte (adolescence, cycles irréguliers, périménopause). */
function modele(elargi: number): Modele {
  const deja = cache.get(elargi);
  if (deja) return deja;
  const R = REGLAGES;
  const m: Modele = { logs: [], probas: [], prior: new Float64Array(0) };
  const prior: number[] = [];
  for (let mu = 20; mu <= 60; mu += mu < 40 ? 0.5 : 1)
    for (const s of ECARTS) {
      const p = new Float64Array(N);
      let total = 0;
      for (let i = 0; i < N; i++) {
        const z = (CYCLE_MIN + i - mu) / s;
        p[i] = cloche(z > 0 ? z / R.skew : z * R.skew, R.nu);
        total += p[i];
      }
      for (let i = 0; i < N; i++) p[i] = (1 - R.eps) * (p[i] / total) + R.eps / N;
      m.probas.push(p);
      m.logs.push(p.map(Math.log));
      const zs = (Math.log(s) - Math.log(R.sg * elargi) - R.link * (mu - R.m0)) / R.lsg;
      prior.push(Math.log(cloche((mu - R.m0) / R.s0, R.nu0)) - 0.5 * zs * zs + (mu < 40 ? 0 : Math.log(2)));
    }
  m.prior = Float64Array.from(prior);
  cache.set(elargi, m);
  return m;
}

/** Probabilité de chaque durée du prochain cycle (index 0 = 15 jours), du plus ancien au plus récent. */
export function loiProchainCycle(durees: number[], elargi = 1): Float64Array {
  const M = modele(elargi);
  const poids = Float64Array.from(M.prior);
  durees.forEach((d, k) => {
    const w = Math.pow(REGLAGES.decay, durees.length - 1 - k);
    for (let j = 0; j < poids.length; j++) poids[j] += w * M.logs[j][d - CYCLE_MIN];
  });
  let max = -Infinity;
  for (const x of poids) if (x > max) max = x;
  const loi = new Float64Array(N);
  let total = 0;
  for (let j = 0; j < poids.length; j++) {
    const w = Math.exp(poids[j] - max);
    if (w < 1e-6) continue;
    total += w;
    for (let i = 0; i < N; i++) loi[i] += w * M.probas[j][i];
  }
  return loi.map((x) => x / total);
}

/** Médiane et plus petite fourchette contenant la part voulue, sachant que le cycle dure au moins « min » jours. */
export function resumer(loi: Float64Array, min: number = CYCLE_MIN, part = CONFIANCE): { centre: number; de: number; a: number } {
  const i0 = Math.max(0, min - CYCLE_MIN);
  let total = 0;
  for (let i = i0; i < N; i++) total += loi[i];
  let centre = N - 1;
  for (let i = i0, c = 0; i < N; i++) {
    c += loi[i];
    if (c >= total / 2) {
      centre = i;
      break;
    }
  }
  let meilleur = { i: i0, j: N - 1, c: total };
  for (let i = i0; i < N; i++)
    for (let j = i, c = 0; j < N; j++) {
      c += loi[j];
      if (c < part * total) continue;
      const mieux = j - i - (meilleur.j - meilleur.i);
      if (mieux < 0 || (mieux === 0 && c > meilleur.c)) meilleur = { i, j, c };
      break;
    }
  return { centre: centre + CYCLE_MIN, de: meilleur.i + CYCLE_MIN, a: meilleur.j + CYCLE_MIN };
}

const mediane = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

export function prevoir(
  periodes: Periode[],
  o: { profil: TypeProfil; today: CivilDate; dureeCycle?: number | null; irreguliere?: boolean; situation?: Situation | null },
): Prevision {
  const tous = cyclesFrom(periodes);
  const cyclesExclus = tous.filter((c) => !c.valide);
  const valides = tous.filter((c) => c.valide).slice(-CYCLES_MAX);
  const aucune = (raison: Extract<Prevision, { status: 'aucune' }>['raison']): Prevision => ({ status: 'aucune', raison, cyclesValides: valides.length, cyclesExclus });

  if (o.situation === 'grossesse' || o.situation === 'apres_naissance') return aucune('suspendue');
  const dernier = sortPeriods(periodes).at(-1);
  const declaree = o.dureeCycle && o.dureeCycle >= CYCLE_MIN && o.dureeCycle <= CYCLE_MAX ? o.dureeCycle : null;
  if (!dernier || (!valides.length && !declaree)) return aucune('pas_assez_de_cycles');
  const ecoules = diffDays(dernier.date_debut, o.today);
  if (ecoules > CYCLE_MAX) return aucune('trop_longtemps');

  // Un cycle environ double des autres : on le signale, et on ne s'en sert pas.
  const typique = valides.length >= 3 ? mediane(valides.map((c) => c.duree)) : null;
  const oublisPossibles = typique ? valides.filter((c) => c.duree >= 1.75 * typique && c.duree <= 2.3 * typique) : [];
  const appris = valides.filter((c) => !oublisPossibles.includes(c)).map((c) => c.duree);

  const elargi = o.profil === 'adolescente' || o.irreguliere || o.situation === 'perimenopause' ? 1.6 : 1;
  // La durée déclarée compte comme un cycle, le plus ancien : elle s'efface à mesure que de vrais cycles arrivent.
  const loi = loiProchainCycle(declaree ? [declaree, ...appris] : appris, elargi);
  const demiMin = o.profil === 'adolescente' ? 4 : 2;
  const borner = (r: { centre: number; de: number; a: number }, min: number) => ({ ...r, de: Math.max(min, Math.min(r.de, r.centre - demiMin)), a: Math.max(r.a, r.centre + demiMin) });

  const initiale = borner(resumer(loi), CYCLE_MIN);
  // Les règles suivantes n'ont pas encore commencé : seules les durées restant possibles comptent.
  const enCours = !!ongoingPeriod(periodes);
  const min = enCours ? CYCLE_MIN : Math.max(CYCLE_MIN, ecoules);
  const f = borner(resumer(loi, min), min);
  const largeur = f.a - f.de + 1;
  const recents = appris.length ? appris.slice(-CYCLES_RETENUS) : [0];
  return {
    status: 'ok',
    centre: addDays(dernier.date_debut, f.centre),
    debut: addDays(dernier.date_debut, f.de),
    fin: addDays(dernier.date_debut, f.a),
    moyenne: initiale.centre,
    cyclesUtilises: appris.length,
    cyclesExclus,
    oublisPossibles,
    peuFiable: largeur > 11 || Math.max(...recents) - Math.min(...recents) > 10,
    provisoire: appris.length < 2,
    retard: enCours ? 0 : Math.max(0, ecoules - initiale.a),
  };
}
