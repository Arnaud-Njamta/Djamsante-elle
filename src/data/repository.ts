// Couche d'accès aux données : la seule porte vers la base. Elle sera rebranchée
// sur l'API DjamSanté lors de l'intégration, sans toucher aux écrans.
import type { SqlDb } from './sql.ts';
import type { CivilDate } from '../domain/dates.ts';
import { overlaps, type Periode } from '../domain/cycles.ts';
import type { PremieresRegles, TypeProfil } from '../domain/profile.ts';
import type { Situation } from '../domain/prevision.ts';
import { RAPPELS_DEFAUT, type Rappel, type TypeRappel } from '../domain/rappels.ts';
import type { EffetActivites, Flux, JourFlux, Ressenti, Signal, Symptome } from '../domain/signals.ts';

export type Profil = {
  id: string;
  pseudo: string | null;
  annee_naissance: number | null;
  premieres_regles: PremieresRegles | null;
  type_profil: TypeProfil;
  regularite: string | null;
  douleurs: string | null;
  sujet_interet: string | null;
  langue: 'fr' | 'en';
  theme: 'systeme' | 'clair' | 'sombre';
  mode_discret: boolean;
  /** Questionnaire adaptatif (M15), tous facultatifs. */
  duree_cycle_habituelle?: number | null;
  duree_regles_habituelle?: number | null;
  contraception?: string | null;
  diagnostics?: string[] | null;
  /** Choix de ne voir aucune date estimée (C6) ; absent = visible. */
  masquer_estimation?: boolean;
  /** Grossesse, après une naissance, périménopause : change ou suspend la prévision. */
  situation?: Situation | null;
  /** Afficher la période fertile estimée (adultes seulement) ; absent = masquée. */
  periode_fertile?: boolean;
};

export const JOURNAL_MAX = 2000;
/** Une saisie abandonnée n'est pas gardée au-delà. */
export const SAISIE_JOURS_MAX = 30;

export type BrouillonLocal = { id: string; nature: string; cercle: string; titre: string | null; texte: string; anonyme: boolean; modifie_le: string };
export type TypeEnregistrement = 'publication' | 'magazine' | 'masque';

export type EntreeJournal = {
  id: string;
  date: CivilDate;
  texte: string;
  humeur: string | null;
  etiquettes: string[];
  question: string | null;
  cree_le: string;
};

export type PeriodeRow = Periode & { id: string };

export type RessentiComplet = Ressenti & {
  id?: string;
  localisations?: string[];
  humeur?: string | null;
  energie?: string | null;
  sommeil?: string | null;
  note?: string | null;
};

type Deps = { db: SqlDb; uuid: () => string; nowUtc?: () => string; today: () => CivilDate };

export class Repository {
  private readonly db: SqlDb;
  private readonly uuid: () => string;
  private readonly nowUtc: () => string;
  private readonly today: () => CivilDate;

  constructor(deps: Deps) {
    this.db = deps.db;
    this.uuid = deps.uuid;
    this.nowUtc = deps.nowUtc ?? (() => new Date().toISOString());
    this.today = deps.today;
  }

  // --- Profil (une seule ligne) ---
  async getProfil(): Promise<Profil | null> {
    const [row] = await this.db.all<Omit<Profil, 'mode_discret' | 'diagnostics' | 'masquer_estimation' | 'periode_fertile'> & { mode_discret: number; diagnostics: string | null; masquer_estimation: number; periode_fertile: number }>('SELECT * FROM profil LIMIT 1;');
    return row ? { ...row, mode_discret: !!row.mode_discret, masquer_estimation: !!row.masquer_estimation, periode_fertile: !!row.periode_fertile, diagnostics: row.diagnostics ? (JSON.parse(row.diagnostics) as string[]) : null } : null;
  }

  async saveProfil(p: Omit<Profil, 'id'>): Promise<Profil> {
    const existing = await this.getProfil();
    const now = this.nowUtc();
    const v = [
      p.pseudo,
      p.annee_naissance,
      p.premieres_regles,
      p.type_profil,
      p.regularite,
      p.douleurs,
      p.sujet_interet,
      p.langue,
      p.theme,
      p.mode_discret ? 1 : 0,
      p.duree_cycle_habituelle ?? null,
      p.duree_regles_habituelle ?? null,
      p.contraception ?? null,
      p.diagnostics?.length ? JSON.stringify(p.diagnostics) : null,
      p.masquer_estimation ? 1 : 0,
      p.situation ?? null,
      p.periode_fertile ? 1 : 0,
    ];
    if (existing) {
      await this.db.run(
        `UPDATE profil SET pseudo=?, annee_naissance=?, premieres_regles=?, type_profil=?, regularite=?, douleurs=?, sujet_interet=?, langue=?, theme=?, mode_discret=?, duree_cycle_habituelle=?, duree_regles_habituelle=?, contraception=?, diagnostics=?, masquer_estimation=?, situation=?, periode_fertile=?, modifie_le=? WHERE id=?;`,
        [...v, now, existing.id],
      );
      return { ...p, masquer_estimation: !!p.masquer_estimation, periode_fertile: !!p.periode_fertile, id: existing.id };
    }
    const id = this.uuid();
    await this.db.run(
      `INSERT INTO profil (pseudo, annee_naissance, premieres_regles, type_profil, regularite, douleurs, sujet_interet, langue, theme, mode_discret, duree_cycle_habituelle, duree_regles_habituelle, contraception, diagnostics, masquer_estimation, situation, periode_fertile, id, cree_le, modifie_le) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?);`,
      [...v, id, now, now],
    );
    return { ...p, masquer_estimation: !!p.masquer_estimation, periode_fertile: !!p.periode_fertile, id };
  }

  // --- Saisies en cours (C2) : texte pas encore enregistré, chiffré comme le reste ---
  async getSaisie<T>(cle: string): Promise<{ contenu: T; modifie_le: string } | null> {
    const [row] = await this.db.all<{ contenu: string; modifie_le: string }>('SELECT contenu, modifie_le FROM saisie_en_cours WHERE cle=?;', [cle]);
    return row ? { contenu: JSON.parse(row.contenu) as T, modifie_le: row.modifie_le } : null;
  }

  async setSaisie(cle: string, contenu: unknown): Promise<void> {
    await this.db.run('INSERT INTO saisie_en_cours (cle, contenu, modifie_le) VALUES (?,?,?) ON CONFLICT(cle) DO UPDATE SET contenu=excluded.contenu, modifie_le=excluded.modifie_le;', [
      cle,
      JSON.stringify(contenu),
      this.nowUtc(),
    ]);
  }

  async deleteSaisie(cle: string): Promise<void> {
    await this.db.run('DELETE FROM saisie_en_cours WHERE cle=?;', [cle]);
  }

  async purgeSaisies(): Promise<void> {
    const limite = new Date(Date.parse(this.nowUtc()) - SAISIE_JOURS_MAX * 86_400_000).toISOString();
    await this.db.run('DELETE FROM saisie_en_cours WHERE modifie_le < ?;', [limite]);
  }

  /** Enregistre pour de bon et supprime la saisie d'un seul bloc : jamais l'un sans l'autre. */
  private async clore(saisie: string | undefined, save: () => Promise<void>): Promise<void> {
    if (!saisie) return save();
    await this.db.transaction(async () => {
      await save();
      await this.deleteSaisie(saisie);
    });
  }

  // --- Journal intime (M11) : jamais envoyé, ni à l'IA, ni dans l'étude, ni dans le résumé ---
  async listJournal(): Promise<EntreeJournal[]> {
    const rows = await this.db.all<{ id: string; date: string; texte: string; humeur: string | null; etiquettes: string | null; question: string | null; cree_le: string }>(
      'SELECT id, date, texte, humeur, etiquettes, question, cree_le FROM journal ORDER BY date DESC, cree_le DESC;',
    );
    return rows.map((r) => ({ ...r, etiquettes: r.etiquettes ? (JSON.parse(r.etiquettes) as string[]) : [] }));
  }

  async saveJournal(e: Omit<EntreeJournal, 'id' | 'cree_le'> & { id?: string }, saisie?: string): Promise<string> {
    const texte = e.texte.trim();
    if (!texte) throw new Error('texte_vide');
    if (texte.length > JOURNAL_MAX) throw new Error('texte_trop_long');
    if (e.date > this.today()) throw new Error('date_future');
    const now = this.nowUtc();
    const tags = e.etiquettes?.length ? JSON.stringify(e.etiquettes) : null;
    const existant = e.id;
    if (existant) {
      await this.clore(saisie, () => this.db.run('UPDATE journal SET date=?, texte=?, humeur=?, etiquettes=?, question=?, modifie_le=? WHERE id=?;', [e.date, texte, e.humeur ?? null, tags, e.question ?? null, now, existant]));
      return existant;
    }
    const id = this.uuid();
    await this.clore(saisie, () => this.db.run('INSERT INTO journal (id, date, texte, humeur, etiquettes, question, cree_le, modifie_le) VALUES (?,?,?,?,?,?,?,?);', [id, e.date, texte, e.humeur ?? null, tags, e.question ?? null, now, now]));
    return id;
  }

  async deleteJournal(id: string): Promise<void> {
    await this.db.run('DELETE FROM journal WHERE id=?;', [id]);
  }

  // --- Communauté (M12) : brouillons et enregistrements, jamais envoyés ---
  async listBrouillons(): Promise<BrouillonLocal[]> {
    const rows = await this.db.all<Omit<BrouillonLocal, 'anonyme'> & { anonyme: number }>('SELECT id, nature, cercle, titre, texte, anonyme, modifie_le FROM brouillon ORDER BY modifie_le DESC;');
    return rows.map((r) => ({ ...r, anonyme: !!r.anonyme }));
  }

  async saveBrouillon(b: Omit<BrouillonLocal, 'id' | 'modifie_le'> & { id?: string }): Promise<string> {
    const texte = b.texte.trim();
    if (!texte && !b.titre?.trim()) throw new Error('texte_vide');
    if (texte.length > 8000) throw new Error('texte_trop_long');
    const now = this.nowUtc();
    const titre = b.titre?.trim() || null;
    if (b.id) {
      await this.db.run('UPDATE brouillon SET nature=?, cercle=?, titre=?, texte=?, anonyme=?, modifie_le=? WHERE id=?;', [b.nature, b.cercle, titre, texte, b.anonyme ? 1 : 0, now, b.id]);
      return b.id;
    }
    const id = this.uuid();
    await this.db.run('INSERT INTO brouillon (id, nature, cercle, titre, texte, anonyme, cree_le, modifie_le) VALUES (?,?,?,?,?,?,?,?);', [id, b.nature, b.cercle, titre, texte, b.anonyme ? 1 : 0, now, now]);
    return id;
  }

  async deleteBrouillon(id: string): Promise<void> {
    await this.db.run('DELETE FROM brouillon WHERE id=?;', [id]);
  }

  async listEnregistrements(type?: TypeEnregistrement): Promise<{ cible: string; type: TypeEnregistrement; cree_le: string }[]> {
    const rows = type
      ? await this.db.all<{ cible: string; type: TypeEnregistrement; cree_le: string }>('SELECT cible, type, cree_le FROM enregistrement WHERE type=? ORDER BY cree_le DESC;', [type])
      : await this.db.all<{ cible: string; type: TypeEnregistrement; cree_le: string }>('SELECT cible, type, cree_le FROM enregistrement ORDER BY cree_le DESC;');
    // La clé stockée est « type:cible » : une même publication peut être enregistrée et masquée.
    return rows.map((r) => ({ ...r, cible: r.cible.slice(r.type.length + 1) }));
  }

  /** Ajoute ou retire un enregistrement ; renvoie l'état final. */
  async toggleEnregistrement(id: string, type: TypeEnregistrement): Promise<boolean> {
    const cible = `${type}:${id}`;
    const found = await this.db.all<{ id: string }>('SELECT id FROM enregistrement WHERE cible=?;', [cible]);
    if (found.length) {
      await this.db.run('DELETE FROM enregistrement WHERE cible=?;', [cible]);
      return false;
    }
    const now = this.nowUtc();
    await this.db.run('INSERT INTO enregistrement (id, cible, type, cree_le, modifie_le) VALUES (?,?,?,?,?);', [this.uuid(), cible, type, now, now]);
    return true;
  }

  // --- Périodes de règles ---
  async listPeriodes(): Promise<PeriodeRow[]> {
    const rows = await this.db.all<{ id: string; date_debut: string; date_fin: string | null; en_cours: number }>(
      'SELECT id, date_debut, date_fin, en_cours FROM periode_regles ORDER BY date_debut;',
    );
    return rows.map((r) => ({ ...r, en_cours: !!r.en_cours }));
  }

  /** Refuse une période qui en chevauche une autre, ou une fin avant le début. */
  async savePeriode(p: { id?: string; date_debut: CivilDate; date_fin: CivilDate | null; en_cours?: boolean }): Promise<PeriodeRow> {
    if (p.date_fin && p.date_fin < p.date_debut) throw new Error('fin_avant_debut');
    if (p.date_debut > this.today() || (p.date_fin !== null && p.date_fin > this.today())) throw new Error('date_future');
    const others = (await this.listPeriodes()).filter((o) => o.id !== p.id);
    const candidate = { ...p, en_cours: p.date_fin === null && p.en_cours !== false };
    if (others.some((o) => overlaps(o, candidate, this.today()))) throw new Error('chevauchement');
    const now = this.nowUtc();
    // Par défaut, une période sans fin est « en cours » ; en_cours: false = fin non notée.
    const en_cours = p.date_fin === null && p.en_cours !== false ? 1 : 0;
    if (p.id) {
      await this.db.run('UPDATE periode_regles SET date_debut=?, date_fin=?, en_cours=?, modifie_le=? WHERE id=?;', [p.date_debut, p.date_fin, en_cours, now, p.id]);
      return { id: p.id, date_debut: p.date_debut, date_fin: p.date_fin, en_cours: !!en_cours };
    }
    const id = this.uuid();
    await this.db.run('INSERT INTO periode_regles (id, date_debut, date_fin, en_cours, cree_le, modifie_le) VALUES (?,?,?,?,?,?);', [id, p.date_debut, p.date_fin, en_cours, now, now]);
    return { id, date_debut: p.date_debut, date_fin: p.date_fin, en_cours: !!en_cours };
  }

  async deletePeriode(id: string) {
    await this.db.run('DELETE FROM periode_regles WHERE id=?;', [id]);
  }

  // --- Flux ---
  async listFlux(): Promise<JourFlux[]> {
    return this.db.all<JourFlux>('SELECT date, flux FROM jour_flux ORDER BY date;');
  }

  async setFlux(date: CivilDate, flux: Flux | null) {
    if (flux === null) return this.db.run('DELETE FROM jour_flux WHERE date=?;', [date]);
    const now = this.nowUtc();
    await this.db.run(
      'INSERT INTO jour_flux (id, date, flux, cree_le, modifie_le) VALUES (?,?,?,?,?) ON CONFLICT(date) DO UPDATE SET flux=excluded.flux, modifie_le=excluded.modifie_le;',
      [this.uuid(), date, flux, now, now],
    );
  }

  // --- Ressentis (un par jour) ---
  async listRessentis(): Promise<RessentiComplet[]> {
    const rows = await this.db.all<Record<string, string | number | null>>('SELECT * FROM ressenti ORDER BY date;');
    return rows.map((r) => ({
      id: r.id as string,
      date: r.date as string,
      douleur: r.douleur as number | null,
      localisations: JSON.parse(r.localisations as string),
      humeur: r.humeur as string | null,
      energie: r.energie as string | null,
      sommeil: r.sommeil as string | null,
      symptomes: JSON.parse(r.symptomes as string) as Symptome[],
      effet_activites: r.effet_activites as EffetActivites | null,
      note: r.note as string | null,
    }));
  }

  async saveRessenti(r: RessentiComplet, saisie?: string) {
    if (r.douleur != null && (r.douleur < 0 || r.douleur > 10)) throw new Error('douleur_hors_limites');
    if (r.note && r.note.length > 300) throw new Error('note_trop_longue');
    const now = this.nowUtc();
    await this.clore(saisie, () => this.db.run(
      `INSERT INTO ressenti (id, date, douleur, localisations, humeur, energie, sommeil, symptomes, effet_activites, note, cree_le, modifie_le)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(date) DO UPDATE SET douleur=excluded.douleur, localisations=excluded.localisations, humeur=excluded.humeur,
         energie=excluded.energie, sommeil=excluded.sommeil, symptomes=excluded.symptomes, effet_activites=excluded.effet_activites,
         note=excluded.note, modifie_le=excluded.modifie_le;`,
      [
        this.uuid(),
        r.date,
        r.douleur ?? null,
        JSON.stringify(r.localisations ?? []),
        r.humeur ?? null,
        r.energie ?? null,
        r.sommeil ?? null,
        JSON.stringify(r.symptomes ?? []),
        r.effet_activites ?? null,
        r.note ?? null,
        now,
        now,
      ],
    ));
  }

  async deleteRessenti(date: CivilDate) {
    await this.db.run('DELETE FROM ressenti WHERE date=?;', [date]);
  }

  // --- Rappels (lot 3) ---
  async listRappels(): Promise<Rappel[]> {
    const rows = await this.db.all<{ type: TypeRappel; actif: number; heure: string; avance: number }>('SELECT type, actif, heure, avance FROM rappel;');
    return RAPPELS_DEFAUT.map((d) => {
      const r = rows.find((x) => x.type === d.type);
      return r ? { type: r.type, actif: !!r.actif, heure: r.heure, avance: r.avance } : d;
    });
  }

  async saveRappel(r: Rappel) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.heure)) throw new Error('heure_invalide');
    await this.db.run(
      'INSERT INTO rappel (type, actif, heure, avance, modifie_le) VALUES (?,?,?,?,?) ON CONFLICT(type) DO UPDATE SET actif=excluded.actif, heure=excluded.heure, avance=excluded.avance, modifie_le=excluded.modifie_le;',
      [r.type, r.actif ? 1 : 0, r.heure, r.avance, this.nowUtc()],
    );
  }

  // --- Consentements (historique conservé : on ajoute, on ne modifie pas) ---
  async setConsent(type: 'ia' | 'ia_suivi' | 'sauvegarde' | 'parental' | 'statistiques', accorde: boolean) {
    const now = this.nowUtc();
    await this.db.run('INSERT INTO consentement (id, type, accorde, date, cree_le, modifie_le) VALUES (?,?,?,?,?,?);', [this.uuid(), type, accorde ? 1 : 0, now, now, now]);
  }

  async consents(): Promise<Record<string, boolean>> {
    const rows = await this.db.all<{ type: string; accorde: number }>(
      'SELECT type, accorde FROM consentement c WHERE rowid = (SELECT max(rowid) FROM consentement WHERE type = c.type) ORDER BY type;',
    );
    return Object.fromEntries(rows.map((r) => [r.type, !!r.accorde]));
  }

  // --- Signaux déjà montrés ---
  async recordSignals(signals: Signal[]): Promise<Signal[]> {
    const now = this.nowUtc();
    const fresh: Signal[] = [];
    for (const s of signals) {
      const before = await this.db.all<{ n: number }>('SELECT count(*) AS n FROM signal WHERE type=? AND date_detection=?;', [s.code, s.date]);
      if (before[0].n === 0) {
        await this.db.run('INSERT INTO signal (id, type, niveau, version_regles, date_detection, cree_le, modifie_le) VALUES (?,?,?,?,?,?,?);', [
          this.uuid(),
          s.code,
          s.niveau,
          s.version,
          s.date,
          now,
          now,
        ]);
        fresh.push(s);
      }
    }
    return fresh;
  }

  /** Export de toutes les données (F10.5). */
  async exportAll() {
    return {
      format: 'djamsante-femme/export/v1',
      exporte_le: this.nowUtc(),
      profil: await this.getProfil(),
      periodes: await this.listPeriodes(),
      flux: await this.listFlux(),
      ressentis: await this.listRessentis(),
      journal: await this.listJournal(),
      brouillons: await this.listBrouillons(),
      enregistrements: await this.listEnregistrements(),
      saisies_en_cours: (await this.db.all<{ cle: string; contenu: string; modifie_le: string }>('SELECT cle, contenu, modifie_le FROM saisie_en_cours ORDER BY cle;')).map((x) => ({ ...x, contenu: JSON.parse(x.contenu) as unknown })),
      rappels: await this.listRappels(),
      consentements: await this.db.all('SELECT type, accorde, date FROM consentement ORDER BY date;'),
      signaux: await this.db.all('SELECT type, niveau, version_regles, date_detection, vu_le FROM signal ORDER BY date_detection;'),
    };
  }
}
