// Règles des comptes. Fonctionnement expliqué dans serveur/COMPTES.md.
// Il n'existe volontairement aucune fonction pour ouvrir ou réinitialiser le compte d'une autre personne.
import { createHash, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';
import { empreinteTexte } from './invitations.ts';

export class Refus extends Error {
  readonly statut: 400 | 401 | 403 | 404 | 409 | 422 | 429;
  readonly motif: string;
  readonly details: { champ?: string; raison?: string };
  constructor(statut: Refus['statut'], motif: string, details: Refus['details'] = {}) {
    super(motif);
    this.details = details;
    this.statut = statut;
    this.motif = motif;
  }
}

export type Etat = 'code_a_confirmer' | 'actif';
export type Appareil = 'telephone' | 'tablette';
export type CodePropose = { identifiant: string; verificateur: string };
type Evenement = 'compte_cree' | 'code_confirme' | 'code_renouvele' | 'compte_recupere' | 'telephone_ajoute' | 'telephone_ferme' | 'autres_telephones_fermes';
export type Moi = { compte: string; session: string };

const octets = (hex: string) => Buffer.from(hex, 'hex');
const sha256 = (b: Buffer) => createHash('sha256').update(b).digest();

/** 6 chiffres affichés sur les deux téléphones : ils prouvent qu'il s'agit du même. */
const controle = (demande: Buffer) => String(sha256(demande).readUIntBE(0, 6) % 1_000_000).padStart(6, '0');

export class Comptes {
  private readonly base: pg.Pool;
  constructor(base: pg.Pool) {
    this.base = base;
  }

  private async transaction<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
    const c = await this.base.connect();
    let casse: Error | undefined;
    try {
      await c.query('BEGIN');
      const r = await fn(c);
      await c.query('COMMIT');
      return r;
    } catch (e) {
      await c.query('ROLLBACK').catch((x: Error) => (casse = x));
      throw e;
    } finally {
      c.release(casse);
    }
  }

  /** Une seule opération à la fois sur un même compte ou une même invitation. Libéré à la fin de la transaction. */
  private async verrou(c: pg.PoolClient, sujet: string) {
    await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [sujet]);
  }

  private async noter(c: pg.PoolClient, compte: string, type: Evenement) {
    await c.query('INSERT INTO communaute.evenement (compte_id, type) VALUES ($1, $2)', [compte, type]);
  }

  async etat(c: pg.PoolClient, compte: string): Promise<Etat> {
    const r = await c.query("SELECT 1 FROM communaute.code_recuperation WHERE compte_id = $1 AND etat = 'actif' AND utilise_le IS NULL", [compte]);
    return r.rowCount ? 'actif' : 'code_a_confirmer';
  }

  private async exigerActif(c: pg.PoolClient, compte: string) {
    if ((await this.etat(c, compte)) !== 'actif') throw new Refus(409, 'code_a_confirmer');
  }

  private async proposerCode(c: pg.PoolClient, compte: string, code: CodePropose) {
    await c.query("DELETE FROM communaute.code_recuperation WHERE compte_id = $1 AND etat = 'propose'", [compte]);
    await c.query('INSERT INTO communaute.code_recuperation (compte_id, identifiant, verificateur) VALUES ($1, $2, $3)', [compte, octets(code.identifiant), octets(code.verificateur)]);
  }

  /** Vérifie la connexion, puis la revérifie une fois le compte réservé : une fermeture simultanée l'emporte toujours. */
  avecSession<T>(secret: string, fn: (c: pg.PoolClient, moi: Moi) => Promise<T>): Promise<T> {
    const empreinte = sha256(octets(secret));
    const lire = 'SELECT id, compte_id FROM communaute.session WHERE empreinte = $1';
    return this.transaction(async (c) => {
      const vue = (await c.query<{ id: string; compte_id: string }>(lire, [empreinte])).rows[0];
      if (!vue) throw new Refus(401, 'connexion_requise');
      await this.verrou(c, vue.compte_id);
      const s = (await c.query<{ id: string; compte_id: string }>(lire, [empreinte])).rows[0];
      if (!s || s.compte_id !== vue.compte_id) throw new Refus(401, 'connexion_requise');
      await c.query('UPDATE communaute.session SET vue_le = current_date WHERE id = $1 AND vue_le <> current_date', [s.id]);
      return fn(c, { compte: s.compte_id, session: s.id });
    });
  }

  creer(d: { invitation: string; session: string; appareil: Appareil; code: CodePropose }): Promise<Etat> {
    const invitation = empreinteTexte(d.invitation);
    return this.transaction<Etat>(async (c) => {
      await this.verrou(c, invitation.toString('hex'));
      const i = (await c.query<{ utilisee: boolean; utilisee_par: string | null; acces_fictif: 'adulte' | 'ado' | null }>('SELECT utilisee, utilisee_par, acces_fictif FROM communaute.invitation WHERE empreinte = $1', [invitation])).rows[0];
      if (!i) throw new Refus(403, 'refus');
      if (i.utilisee) {
        // Même téléphone, réponse perdue : la création continue, tant que le code n'est pas confirmé.
        if (!i.utilisee_par) throw new Refus(403, 'refus');
        await this.verrou(c, i.utilisee_par);
        const s = await c.query('SELECT 1 FROM communaute.session WHERE compte_id = $1 AND empreinte = $2', [i.utilisee_par, octets(d.session)]);
        const confirme = await c.query("SELECT 1 FROM communaute.code_recuperation WHERE compte_id = $1 AND etat = 'actif'", [i.utilisee_par]);
        if (!s.rowCount || confirme.rowCount) throw new Refus(403, 'refus');
        await this.proposerCode(c, i.utilisee_par, d.code);
        return 'code_a_confirmer';
      }
      const compte = (await c.query<{ id: string }>('INSERT INTO communaute.compte DEFAULT VALUES RETURNING id')).rows[0]!.id;
      await c.query('UPDATE communaute.invitation SET utilisee = true, utilisee_par = $2 WHERE empreinte = $1', [invitation, compte]);
      await c.query("INSERT INTO communaute.session (compte_id, empreinte, origine, appareil) VALUES ($1, $2, 'creation', $3)", [compte, octets(d.session), d.appareil]);
      if (i.acces_fictif) await c.query("INSERT INTO communaute.attestation_age (compte_id, espace, methode) VALUES ($1, $2, 'fictive')", [compte, i.acces_fictif]);
      await this.proposerCode(c, compte, d.code);
      await this.noter(c, compte, 'compte_cree');
      return 'code_a_confirmer';
    });
  }

  async evenements(c: pg.PoolClient, compte: string, choix: 'recents' | 'tous') {
    const ordre = choix === 'recents' ? 'DESC LIMIT 50' : 'ASC';
    return (await c.query<{ type: Evenement; le: string }>(`SELECT type, to_char(le, 'YYYY-MM-DD') AS le FROM communaute.evenement WHERE compte_id = $1 ORDER BY id ${ordre}`, [compte])).rows;
  }

  /** L'ancien code reste valable jusqu'à la confirmation du nouveau. */
  renouveler(secret: string, code: CodePropose): Promise<void> {
    return this.avecSession(secret, (c, moi) => this.proposerCode(c, moi.compte, code));
  }

  confirmerCode(secret: string, d: { preuve: string; consequences: string }): Promise<Etat> {
    const verificateur = sha256(octets(d.preuve));
    return this.avecSession<Etat>(secret, async (c, moi) => {
      const codes = (await c.query<{ id: string; etat: string; verificateur: Buffer; utilise_le: Date | null }>('SELECT id, etat, verificateur, utilise_le FROM communaute.code_recuperation WHERE compte_id = $1', [moi.compte])).rows;
      const actif = codes.find((x) => x.etat === 'actif');
      const propose = codes.find((x) => x.etat === 'propose');
      if (propose && timingSafeEqual(propose.verificateur, verificateur)) {
        if (actif) await c.query('DELETE FROM communaute.code_recuperation WHERE id = $1', [actif.id]);
        await c.query("UPDATE communaute.code_recuperation SET etat = 'actif', confirme_le = now(), consequences = $2 WHERE id = $1", [propose.id, d.consequences]);
        await c.query('DELETE FROM communaute.appairage WHERE compte_id = $1', [moi.compte]);
        await this.noter(c, moi.compte, actif ? 'code_renouvele' : 'code_confirme');
        return 'actif';
      }
      // Réponse perdue : ce code est déjà confirmé.
      if (actif && !actif.utilise_le && timingSafeEqual(actif.verificateur, verificateur)) return 'actif';
      throw new Refus(403, 'refus');
    });
  }

  recuperer(d: { identifiant: string; preuve: string; session: string; appareil: Appareil }): Promise<Etat> {
    const verificateur = sha256(octets(d.preuve));
    const session = octets(d.session);
    const lire = "SELECT id, compte_id, verificateur, utilise_le FROM communaute.code_recuperation WHERE identifiant = $1 AND etat = 'actif'";
    type Ligne = { id: string; compte_id: string; verificateur: Buffer; utilise_le: Date | null };
    return this.transaction<Etat>(async (c) => {
      const vu = (await c.query<Ligne>(lire, [octets(d.identifiant)])).rows[0];
      if (!vu) throw new Refus(403, 'refus');
      await this.verrou(c, vu.compte_id);
      const code = (await c.query<Ligne>(lire, [octets(d.identifiant)])).rows[0];
      if (!code || !timingSafeEqual(code.verificateur, verificateur)) throw new Refus(403, 'refus');
      const deja = await c.query('SELECT 1 FROM communaute.session WHERE compte_id = $1 AND empreinte = $2', [code.compte_id, session]);
      if (deja.rowCount && code.utilise_le) return 'code_a_confirmer'; // réponse perdue
      await c.query('DELETE FROM communaute.appairage WHERE compte_id = $1', [code.compte_id]);
      await c.query('DELETE FROM communaute.session WHERE compte_id = $1', [code.compte_id]);
      await c.query("DELETE FROM communaute.code_recuperation WHERE compte_id = $1 AND etat = 'propose'", [code.compte_id]);
      await c.query('UPDATE communaute.code_recuperation SET utilise_le = now() WHERE id = $1', [code.id]);
      await c.query("INSERT INTO communaute.session (compte_id, empreinte, origine, appareil) VALUES ($1, $2, 'recuperation', $3)", [code.compte_id, session, d.appareil]);
      await this.noter(c, code.compte_id, 'compte_recupere');
      return 'code_a_confirmer';
    });
  }

  sessions(secret: string) {
    return this.avecSession(secret, async (c, moi) =>
      (await c.query<{ id: string; appareil: Appareil; origine: string; vueLe: string; actuelle: boolean }>(
        `SELECT id, appareil, origine, to_char(vue_le, 'YYYY-MM-DD') AS "vueLe", id = $2 AS actuelle
           FROM communaute.session WHERE compte_id = $1 ORDER BY id = $2 DESC, creee_le DESC, id`,
        [moi.compte, moi.session],
      )).rows);
  }

  fermer(secret: string, id: string): Promise<void> {
    return this.avecSession(secret, async (c, moi) => {
      // Se déconnecter sans code confirmé ferait perdre le compte.
      if (id === moi.session) await this.exigerActif(c, moi.compte);
      const r = await c.query('DELETE FROM communaute.session WHERE id = $1 AND compte_id = $2', [id, moi.compte]);
      if (!r.rowCount) throw new Refus(404, 'introuvable');
      await this.noter(c, moi.compte, 'telephone_ferme');
    });
  }

  fermerAutres(secret: string): Promise<void> {
    return this.avecSession(secret, async (c, moi) => {
      await c.query('DELETE FROM communaute.appairage WHERE compte_id = $1', [moi.compte]);
      const r = await c.query('DELETE FROM communaute.session WHERE compte_id = $1 AND id <> $2', [moi.compte, moi.session]);
      if (r.rowCount) await this.noter(c, moi.compte, 'autres_telephones_fermes');
    });
  }

  /** L'ancien téléphone propose un code court. Une nouvelle proposition remplace la précédente. */
  proposerTelephone(secret: string, code: string): Promise<{ id: string; expireLe: string }> {
    return this.avecSession(secret, async (c, moi) => {
      await this.exigerActif(c, moi.compte);
      await c.query('DELETE FROM communaute.appairage WHERE compte_id = $1', [moi.compte]);
      const r = (await c.query<{ id: string; expire_le: Date }>('INSERT INTO communaute.appairage (compte_id, session_id, empreinte_code) VALUES ($1, $2, $3) RETURNING id, expire_le', [moi.compte, moi.session, empreinteTexte(code)])).rows[0]!;
      return { id: r.id, expireLe: r.expire_le.toISOString() };
    });
  }

  /** Le nouveau téléphone se présente. Cela n'ouvre rien : l'ancien doit accepter. */
  async demanderAjout(d: { code: string; session: string; appareil: Appareil }): Promise<string> {
    const demande = octets(d.session);
    const r = await this.base.query(
      `UPDATE communaute.appairage SET demande_empreinte = $2, demande_appareil = $3
        WHERE empreinte_code = $1 AND expire_le > now() AND (demande_empreinte IS NULL OR demande_empreinte = $2)`,
      [empreinteTexte(d.code), demande, d.appareil],
    );
    if (!r.rowCount) throw new Refus(403, 'refus');
    return controle(demande);
  }

  private async appairage(c: pg.PoolClient, moi: Moi, id: string) {
    const a = (await c.query<{ demande_empreinte: Buffer | null; demande_appareil: Appareil | null }>('SELECT demande_empreinte, demande_appareil FROM communaute.appairage WHERE id = $1 AND compte_id = $2 AND expire_le > now()', [id, moi.compte])).rows[0];
    if (!a) throw new Refus(404, 'introuvable');
    return a;
  }

  voirAjout(secret: string, id: string) {
    return this.avecSession(secret, async (c, moi) => {
      const a = await this.appairage(c, moi, id);
      return a.demande_empreinte ? { etat: 'demande', controle: controle(a.demande_empreinte), appareil: a.demande_appareil } : { etat: 'attente' };
    });
  }

  accepterAjout(secret: string, id: string, chiffres: string): Promise<void> {
    return this.avecSession(secret, async (c, moi) => {
      await this.exigerActif(c, moi.compte);
      const a = await this.appairage(c, moi, id);
      if (!a.demande_empreinte || controle(a.demande_empreinte) !== chiffres) throw new Refus(409, 'chiffres_differents');
      await c.query("INSERT INTO communaute.session (compte_id, empreinte, origine, appareil) VALUES ($1, $2, 'appairage', $3)", [moi.compte, a.demande_empreinte, a.demande_appareil]);
      await c.query('DELETE FROM communaute.appairage WHERE id = $1', [id]);
      await this.noter(c, moi.compte, 'telephone_ajoute');
    });
  }

  annulerAjout(secret: string, id: string): Promise<void> {
    return this.avecSession(secret, async (c, moi) => {
      const r = await c.query('DELETE FROM communaute.appairage WHERE id = $1 AND compte_id = $2', [id, moi.compte]);
      if (!r.rowCount) throw new Refus(404, 'introuvable');
    });
  }
}
