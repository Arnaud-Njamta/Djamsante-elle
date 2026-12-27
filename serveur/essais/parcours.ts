// Démonstration dans le terminal : deux téléphones fictifs et le vrai serveur local.
import { randomBytes } from 'node:crypto';
import { CompteTelephone, ErreurCompte, type CodeAPresenter, type Envoyer } from '../../src/community/compteTelephone.ts';
import { TEXTES_COMPTE } from '../../src/community/compteTextes.ts';
import { creerInvitation } from '../src/comptes/invitations.ts';
import { lireReglages, lireReglagesMigration } from '../src/reglages.ts';

const { port } = lireReglages(process.env, []);
const envoyer: Envoyer = async ({ methode, chemin, corps, secret }) => {
  const r = await fetch(`http://127.0.0.1:${port}${chemin}`, {
    method: methode,
    headers: { ...(corps ? { 'content-type': 'application/json' } : {}), ...(secret ? { authorization: `Bearer ${secret}` } : {}) },
    ...(corps ? { body: JSON.stringify(corps) } : {}),
  });
  const texte = await r.text();
  return { statut: r.status, corps: texte ? JSON.parse(texte) : null, attendre: Number(r.headers.get('retry-after') ?? 0) };
};
const telephone = () => {
  const m = new Map<string, string>();
  return new CompteTelephone({ coffre: { get: async (k) => m.get(k) ?? null, set: async (k, v) => void m.set(k, v), delete: async (k) => void m.delete(k) }, alea: (n) => new Uint8Array(randomBytes(n)), envoyer, appareil: 'telephone' });
};
const confirmer = (t: CompteTelephone, p: CodeAPresenter) => t.confirmerCode(p.groupes.map((g) => p.code.split('-')[g] ?? ''), true);
const refuse = async (quoi: string, fn: () => Promise<unknown>) => {
  try { await fn(); } catch (e) { if (e instanceof ErreurCompte) return console.log(`   ✓ ${quoi} : refusé`); throw e; }
  throw new Error(`${quoi} : aurait dû être refusé`);
};

try {
  const t = TEXTES_COMPTE.fr;
  const a = telephone(), b = telephone(), c = telephone();
  console.log('1. Création sur le téléphone A (compte fictif)');
  const code1 = await a.creer(await creerInvitation(lireReglagesMigration(process.env).base, 'adulte'));
  console.log(`\n   ${t.titre}\n   ${t.role}\n${t.consequences.map((x) => `   • ${x}`).join('\n')}\n\n   Code : ${code1.code}\n   Groupes à retaper : ${code1.groupes.map((g) => g + 1).join(' et ')}\n`);
  console.log(`   ✓ Compte : ${await confirmer(a, code1)}`);

  console.log('2. Ajout du téléphone B depuis A');
  const offre = await a.proposerTelephone();
  const chiffres = await b.rejoindre(offre.code);
  console.log(`   Code court : ${offre.code}. Chiffres à comparer : ${chiffres}`);
  await refuse('B avant l’accord de A', async () => { if (!(await b.ajoutAccepte())) throw new ErreurCompte('attente'); });
  await a.accepterAjout(offre.id, chiffres);
  console.log(`   ✓ B connecté : ${await b.ajoutAccepte()}`);

  console.log('3. A et B perdus, récupération sur le téléphone C');
  const code2 = await c.recuperer(code1.code);
  await refuse('Ancien téléphone A', () => a.moi());
  await refuse('Ancien téléphone B', () => b.moi());
  console.log(`   Nouveau code : ${code2.code}\n   ✓ Compte : ${await confirmer(c, code2)}`);
  await refuse('Ancien code', () => telephone().recuperer(code1.code));
  console.log('4. Profil, catégories, favoris, export et suppression');
  const profil = { public: true, pseudonyme: 'Lune', nomAffiche: null, avatar: '🌙', couleur: '#5034A3', bio: null };
  console.log(`   ✓ Profil : ${(await c.changerProfil(profil)).pseudonyme}`);
  await refuse('Numéro de téléphone dans la bio', () => c.changerProfil({ ...profil, bio: 'Appelle le 677 12 34 56 78' }));
  console.log(`   Catégories : ${(await c.categories()).map((x) => x.titre.fr).join(', ')}`);
  console.log(`   ✓ Favoris : ${(await c.choisirFavoris(['bien_etre'])).join(', ')}`);
  console.log(`   ✓ Export : ${Object.keys(await c.exporter()).join(', ')}`);
  await c.supprimerCompte();
  await refuse('Compte supprimé', () => c.moi());
  await refuse('Récupération du compte supprimé', () => telephone().recuperer(code2.code));
  const ado = telephone();
  await confirmer(ado, await ado.creer(await creerInvitation(lireReglagesMigration(process.env).base, 'ado')));
  await refuse('Catégories dans l’espace 13-17 ans', () => ado.categories());
  await ado.supprimerCompte();
  console.log('Tout s’est passé comme prévu.');
} catch (e) {
  console.error(e instanceof ErreurCompte && e.motif === 'hors_ligne' ? 'Serveur injoignable. Lance « npm run demarrer » dans un autre terminal.' : e instanceof ErreurCompte ? `Refus inattendu : ${e.motif}` : (e as Error).message);
  process.exitCode = 1;
}
