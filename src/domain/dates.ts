// Dates civiles « AAAA-MM-JJ », sans heure ni fuseau (section 9) :
// le 3 mars reste le 3 mars, même si le téléphone change de fuseau.
export type CivilDate = string;

const RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** Nombre de jours depuis le 1970-01-01, calculé en UTC pour éviter les changements d'heure. */
export function toDayNumber(d: CivilDate): number {
  const m = RE.exec(d);
  if (!m) throw new Error(`Date invalide : ${d}`);
  const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, da);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== da) throw new Error(`Date invalide : ${d}`);
  return Math.round(t / DAY_MS);
}

export function fromDayNumber(n: number): CivilDate {
  const d = new Date(n * DAY_MS);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

export const addDays = (d: CivilDate, n: number) => fromDayNumber(toDayNumber(d) + n);
/** b − a en jours. */
export const diffDays = (a: CivilDate, b: CivilDate) => toDayNumber(b) - toDayNumber(a);

/** Date civile du téléphone (heure locale), pour « aujourd'hui ». */
export function localToday(now: Date = new Date()): CivilDate {
  const p = (x: number) => String(x).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Jour de la semaine, lundi = 0 … dimanche = 6 (le calendrier commence le lundi). */
export function weekdayMondayFirst(d: CivilDate): number {
  // 1970-01-01 était un jeudi (3 en partant du lundi).
  return (((toDayNumber(d) + 3) % 7) + 7) % 7;
}

/** Grille d'un mois : semaines de 7 cases, null hors du mois. */
export function monthGrid(year: number, month1: number): (CivilDate | null)[][] {
  const first = `${year}-${String(month1).padStart(2, '0')}-01`;
  const start = toDayNumber(first);
  const nextMonth = month1 === 12 ? `${year + 1}-01-01` : `${year}-${String(month1 + 1).padStart(2, '0')}-01`;
  const length = toDayNumber(nextMonth) - start;
  const cells: (CivilDate | null)[] = Array(weekdayMondayFirst(first)).fill(null);
  for (let i = 0; i < length; i++) cells.push(fromDayNumber(start + i));
  while (cells.length % 7) cells.push(null);
  const weeks: (CivilDate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
