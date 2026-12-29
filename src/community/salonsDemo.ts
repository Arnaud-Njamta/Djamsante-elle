// Salons de DÉMONSTRATION, sans serveur : tout reste en mémoire sur ce téléphone et disparaît à la fermeture.
// Personne ne répond et rien n'est envoyé. Les messages affichés au départ sont inventés et marqués « exemple ».
import { ErreurCompte } from './compteTelephone.ts';
import { detecteDetresse } from './distress.ts';
import type { AuteurEnLigne, Discussions, MessageSalon, Presence, Reaction, Salon, VueSalon } from './echanges.ts';
import { LIMITES, screenText } from './moderation.ts';

type Message = MessageSalon & { repondA: string | null };
type Moi = () => { nom: string; avatar: string; couleur: string };

const exemple = (nom: string, avatar: string, couleur: string): AuteurEnLigne => ({ nom: `${nom} (exemple)`, avatar, couleur, role: 'membre', anonyme: false });
const EQUIPE: AuteurEnLigne = { nom: null, avatar: '💜', couleur: '#5034A3', role: 'equipe', anonyme: false };
const AWA = exemple('Awa', '🌺', '#B83A62'), MIREILLE = exemple('Mireille', '🌿', '#08796F'), NADEGE = exemple('Nadège', '🌙', '#5034A3');

const base = { entree: 'libre', ouvert: true, membre: false, ecriture: 'pas_membre' } as const;
const SALONS: { salon: Salon; messages: [AuteurEnLigne, string, number, number?][] }[] = [
  {
    salon: { ...base, id: 'demo-soir', categorie: 'bien_etre', emoji: '🌿', couleur: '#08796F', visibilite: 'apercu', titre: { fr: 'La pause du soir', en: 'Evening break' }, description: { fr: 'On souffle ensemble en fin de journée. Une astuce, une petite victoire, un coup de fatigue.', en: 'We unwind together at the end of the day. A tip, a small win, a tired moment.' } },
    messages: [
      [EQUIPE, 'Bienvenue ! Ici, on s’écoute et on ne juge pas. Pas de numéro, pas de lien, pas de vente.', 95],
      [AWA, 'Journée longue… ce soir c’est tisane au gingembre et téléphone loin du lit.', 42],
      [MIREILLE, 'Pareil. Et dix minutes de marche avant de rentrer, ça change tout.', 38, 1],
      [NADEGE, 'Je note la marche, merci !', 30, 2],
    ],
  },
  {
    salon: { ...base, id: 'demo-douleurs', categorie: 'douleurs', emoji: '🫶🏾', couleur: '#A03142', visibilite: 'apercu', titre: { fr: 'Les jours difficiles', en: 'The hard days' }, description: { fr: 'Parler des douleurs, et de ce qui aide au quotidien. Personne ici ne remplace une soignante.', en: 'Talking about pain and what helps day to day. Nobody here replaces a health worker.' } },
    messages: [
      [NADEGE, 'Vous arrivez à travailler le premier jour ?', 180],
      [AWA, 'Pas toujours. La bouillotte m’aide, et j’ai fini par en parler à une sage-femme.', 171, 0],
    ],
  },
  {
    salon: { ...base, id: 'demo-confiance', categorie: 'confiance', emoji: '✨', couleur: '#7055C6', visibilite: 'description', titre: { fr: 'Oser le dire', en: 'Daring to say it' }, description: { fr: 'S’entraîner à dire non, à demander, à prendre sa place.', en: 'Practising saying no, asking, and taking your place.' } },
    messages: [[MIREILLE, 'Cette semaine j’ai dit non sans m’excuser. Petite fierté.', 300]],
  },
];

const introuvable = () => new ErreurCompte('introuvable');

export function creerSalonsDemo(moi: Moi, heure: () => number = Date.now): Discussions {
  let ordre = 0;
  let revision = 0;
  const debut = heure();
  const presence = (): Presence => ({ jusqua: new Date(heure() + 3_600_000).toISOString(), prochaines: [] });
  const etat = SALONS.map(({ salon, messages }) => {
    const liste: Message[] = [];
    for (const [auteur, texte, min, cite] of messages)
      liste.push({ id: `${salon.id}-${liste.length}`, ordre: ++ordre, auteur, titre: null, texte, date: new Date(debut - min * 60_000).toISOString(), version: 1, modifiee: false, mienne: false, etat: 'visible', mesReactions: [], cite: null, repondA: cite === undefined ? null : `${salon.id}-${cite}` });
    return { salon: { ...salon }, liste };
  });
  const bloques = new Set<string>();
  const salonDe = (id: string) => {
    const x = etat.find((e) => e.salon.id === id);
    if (!x) throw introuvable();
    return x;
  };
  const messageDe = (id: string, mien?: boolean) => {
    for (const e of etat) {
      const m = e.liste.find((x) => x.id === id);
      if (m && (mien === undefined || m.mienne === mien)) return { e, m };
    }
    throw introuvable();
  };
  const verifier = (texte: string) => {
    const t = texte.trim();
    const raison = !t ? 'vide' : t.length > LIMITES.reponse ? 'trop_long' : screenText(t);
    if (raison) throw new ErreurCompte('texte_refuse', 0, { champ: 'texte', raison });
    return t;
  };

  return {
    async salons() {
      return { moderation: presence(), salons: etat.map((e) => ({ ...e.salon })) };
    },
    async salon(id, f = {}): Promise<VueSalon> {
      const { salon, liste } = salonDe(id);
      const r = String(revision);
      if (f.revision === r) return { inchange: true, revision: r };
      const vus = liste.filter((m) => !m.auteur?.nom || !bloques.has(m.auteur.nom));
      const montres = salon.membre ? vus : salon.visibilite === 'apercu' ? vus.slice(-5) : [];
      const messages = montres.map((m) => {
        const c = m.repondA ? vus.find((x) => x.id === m.repondA) : undefined;
        return { ...m, cite: c ? { id: c.id, auteur: c.auteur, extrait: (c.texte ?? '').slice(0, 90) } : null };
      });
      return { inchange: false, revision: r, salon: { ...salon }, moderation: presence(), suite: false, messages };
    },
    async entrer(id) {
      Object.assign(salonDe(id).salon, { membre: true, ecriture: 'ouverte' });
      revision++;
    },
    async sortir(id) {
      Object.assign(salonDe(id).salon, { membre: false, ecriture: 'pas_membre' });
      revision++;
    },
    async ecrire(id, texte, repondA) {
      const { salon, liste } = salonDe(id);
      if (!salon.membre) throw new ErreurCompte('pas_membre');
      const t = verifier(texte);
      const detresse = detecteDetresse(t);
      const m: Message = { id: `moi-${++ordre}`, ordre, auteur: { ...moi(), role: 'membre', anonyme: false }, titre: null, texte: t, date: new Date(heure()).toISOString(), version: 1, modifiee: false, mienne: true, etat: detresse ? 'en_attente' : 'visible', mesReactions: [], cite: null, repondA };
      liste.push(m);
      revision++;
      return { id: m.id, etat: m.etat, detresse };
    },
    async modifier(id, _titre, texte, version) {
      const { m } = messageDe(id, true);
      if (m.version !== version) throw new ErreurCompte('version_changee');
      const t = verifier(texte);
      if (t !== m.texte) Object.assign(m, { texte: t, version: m.version + 1, modifiee: true });
      revision++;
      return { version: m.version, etat: m.etat, detresse: detecteDetresse(t) };
    },
    async supprimer(id) {
      const { e, m } = messageDe(id, true);
      e.liste.splice(e.liste.indexOf(m), 1);
      revision++;
    },
    async reagir(id, types: Reaction[]) {
      messageDe(id, false).m.mesReactions = [...types];
      revision++;
      return types;
    },
    async signaler(id) {
      messageDe(id, false);
    },
    async bloquer(id) {
      const { m } = messageDe(id, false);
      if (!m.auteur?.nom) throw new ErreurCompte('refus');
      bloques.add(m.auteur.nom);
      revision++;
    },
  };
}
