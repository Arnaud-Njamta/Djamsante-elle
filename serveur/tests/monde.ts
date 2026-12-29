// Un serveur complet sur une base jetable, avec des comptes fictifs prêts à l'emploi.
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { ouvrirBase } from '../src/commun/base.ts';
import { Limites } from '../src/commun/limites.ts';
import { DOSSIER_SQL, migrer } from '../src/commun/migrations.ts';
import { brancherComptes } from '../src/comptes/adresses.ts';
import { creerInvitation, type Acces } from '../src/comptes/invitations.ts';
import { AVATARS, COULEURS } from '../src/comptes/profils.ts';
import { creerServeur, type LigneJournal } from '../src/http/serveur.ts';
import { admin, empreinte, executer, hexa, MOT, nomDeBase, vers } from './outils.ts';

export type Compte = { secret: string; id: string };
export class Monde {
  readonly nom = nomDeBase();
  base!: pg.Pool;
  app!: FastifyInstance;
  journal: LigneJournal[] = [];
  private n = 0;

  sql = (q: string, v?: unknown[]) => executer(vers(this.nom), q, v);
  async ouvrir() {
    await executer(admin, `CREATE DATABASE ${this.nom}`);
    await migrer(vers(this.nom), MOT, DOSSIER_SQL);
    await this.rouvrir();
  }
  async rouvrir() {
    this.base = ouvrirBase(vers(this.nom, 'djam_serveur'));
    this.app = creerServeur({ baseRepond: async () => {}, journal: (l) => this.journal.push(l) });
    brancherComptes(this.app, this.base, new Limites());
  }
  async fermer() {
    await this.base?.end();
    await executer(admin, `DROP DATABASE ${this.nom} WITH (FORCE)`);
  }
  appel = async (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, qui?: Compte, payload?: object) => {
    const r = await this.app.inject({ method, url, ...(payload ? { payload } : {}), headers: qui ? { authorization: `Bearer ${qui.secret}` } : {} });
    return { statut: r.statusCode, corps: r.body ? r.json() : null };
  };
  /** Compte confirmé. Une adulte reçoit aussi un profil et la charte, sauf demande contraire. */
  async compte(acces: Acces, profil: object | false = {}): Promise<Compte> {
    const secret = hexa(32), preuve = hexa(32), invitation = await creerInvitation(vers(this.nom), acces);
    const r = await this.appel('POST', '/v1/comptes', undefined, { invitation, session: empreinte(secret), appareil: 'telephone', code: { identifiant: hexa(16), verificateur: empreinte(preuve) } });
    assert.equal(r.statut, 201);
    const id = (await this.sql('SELECT compte_id AS id FROM communaute.session WHERE empreinte = $1', [Buffer.from(empreinte(secret), 'hex')])).rows[0].id as string;
    const c = { secret, id };
    await this.appel('POST', '/v1/moi/code/confirmer', c, { preuve, consequences: 'v1' });
    if (acces === 'adulte' && profil) {
      const p = await this.appel('PUT', '/v1/moi/profil', c, { public: true, pseudonyme: `Fleur ${String.fromCharCode(65 + (this.n / 26) % 26, 65 + (this.n++ % 26))}`, nomAffiche: null, avatar: AVATARS[0], couleur: COULEURS[0], bio: null, ...profil });
      assert.equal(p.statut, 200, JSON.stringify(p.corps));
      assert.equal((await this.appel('PUT', '/v1/moi/charte', c, { version: 'v1' })).statut, 204);
    }
    return c;
  }
  async publier(qui: Compte, p: object = {}): Promise<string> {
    const r = await this.appel('POST', '/v1/publications', qui, { categorie: 'bien_etre', sousTheme: null, nature: 'temoignage', titre: null, texte: 'Marcher un peu le matin me fait du bien.', anonyme: false, ...p });
    assert.equal(r.statut, 201, JSON.stringify(r.corps));
    return r.corps.id;
  }
  async repondre(qui: Compte, id: string, p: object = {}): Promise<string> {
    const r = await this.appel('POST', `/v1/publications/${id}/reponses`, qui, { texte: 'Merci pour ce partage.', anonyme: false, repondA: null, ...p });
    assert.equal(r.statut, 201, JSON.stringify(r.corps));
    return r.corps.id;
  }
  async salon(responsable: Compte, p: object = {}): Promise<string> {
    const r = await this.appel('POST', '/v1/equipe/salons', responsable, { categorie: 'bien_etre', titreFr: 'Pause du soir', titreEn: 'Evening break', descriptionFr: 'Souffler ensemble.', descriptionEn: 'Take a breath together.', visibilite: 'description', entree: 'libre', ouvert: true, ...p });
    assert.equal(r.statut, 201, JSON.stringify(r.corps));
    return r.corps.id;
  }
  presence = async (qui: Compte, heures = 2): Promise<string> =>
    (await this.appel('POST', '/v1/equipe/permanences', qui, { debut: new Date(Date.now() - 1000).toISOString(), fin: new Date(Date.now() + heures * 3_600_000).toISOString() })).corps.id;
  message = (qui: Compte, salon: string, texte: string, repondA: string | null = null) => this.appel('POST', `/v1/salons/${salon}/messages`, qui, { texte, repondA });
  textes = async (qui: Compte, q = ''): Promise<string[]> => (await this.appel('GET', `/v1/publications${q}`, qui)).corps.publications.map((p: { texte: string }) => p.texte);
}
