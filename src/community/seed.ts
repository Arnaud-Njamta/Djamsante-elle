// Contenus d'EXEMPLE pour la démonstration (autrices fictives, marquées « exemple »). Ils disparaîtront
// avec le vrai serveur. Textes prudents, à relire par le comité médical comme tout contenu de santé.
import type { Auteur, Compte, EntreeHistorique, Publication, QuestionJour, ReponseQuestion, Signalement } from './api.ts';

type Seed = Omit<Publication, 'mesReactions' | 'mienne' | 'soutenue'> & { remerciements: number };

const equipe: Auteur = { nom: 'Équipe DjamSanté (exemple)', avatar: '💜', couleur: '#5034A3', role: 'admin', anonyme: false };
const sageFemme: Auteur = { nom: 'Sage-femme (exemple)', avatar: '🩺', couleur: '#08796F', role: 'pro', anonyme: false };
const anonyme: Auteur = { nom: null, avatar: '🌙', couleur: '#6B6580', role: 'membre', anonyme: true };
const m = (nom: string, avatar: string, couleur: string): Auteur => ({ nom: `${nom} (exemple)`, avatar, couleur, role: 'membre', anonyme: false });

const base = { type: 'publication' as const, statut: 'publie' as const, demo: true, reponses: [] };

export const SEED_POSTS: Seed[] = [
  // --- Espace adultes ---
  {
    ...base, id: 'p1', espace: 'adulte', nature: 'astuce', cercle: 'douleurs', remerciements: 12,
    texte: 'Pour les crampes, une bouillotte sur le bas du ventre et une petite marche m’aident beaucoup. Et vous, qu’est-ce qui vous soulage ?',
    auteur: m('Mireille', '🌺', '#B83A62'), date: '2026-12-15T07:30:00.000Z',
    reponses: [
      { id: 'p1r1', auteur: anonyme, texte: 'Une tisane chaude et m’allonger sur le côté, jambes pliées.', date: '2026-12-15T08:10:00.000Z', statut: 'publie' },
      { id: 'p1r2', auteur: sageFemme, texte: 'La chaleur et le mouvement doux sont de bons réflexes. Si la douleur vous empêche de travailler, parlez-en à un professionnel.', date: '2026-12-15T09:00:00.000Z', statut: 'publie' },
    ],
  },
  {
    ...base, id: 'p2', espace: 'adulte', nature: 'question', cercle: 'contraception', remerciements: 4,
    texte: 'Depuis que j’ai un implant, mes règles sont devenues très irrégulières. Est-ce que d’autres ont vécu ça ?',
    auteur: anonyme, date: '2026-12-14T19:00:00.000Z',
    reponses: [{ id: 'p2r1', auteur: sageFemme, texte: 'C’est un effet fréquent de l’implant, surtout les premiers mois. Si cela vous gêne, un rendez-vous permet d’en parler et de revoir les options.', date: '2026-12-14T21:00:00.000Z', statut: 'publie' }],
  },
  {
    ...base, id: 'p3', espace: 'adulte', nature: 'astuce', cercle: 'bien_etre', remerciements: 20,
    texte: 'Petit rappel bienveillant : se reposer pendant ses règles, ce n’est pas de la paresse. Prenez soin de vous aujourd’hui 💜',
    auteur: equipe, date: '2026-12-13T12:00:00.000Z',
  },
  {
    ...base, id: 'p4', espace: 'adulte', nature: 'temoignage', cercle: 'douleurs', remerciements: 31,
    texte: 'On m’a enfin diagnostiqué une endométriose après 6 ans. Si vous avez très mal à chaque cycle, insistez auprès des médecins. Ce n’est pas « dans la tête ».',
    auteur: m('Solange', '🌸', '#7055C6'), date: '2026-12-12T16:20:00.000Z',
  },
  {
    ...base, id: 'p5', espace: 'adulte', nature: 'question', cercle: 'question_pro', remerciements: 6,
    texte: 'Est-ce normal d’avoir des règles plus abondantes après 40 ans ?',
    auteur: anonyme, date: '2026-12-11T10:00:00.000Z',
    reponses: [{ id: 'p5r1', auteur: sageFemme, texte: 'Les changements hormonaux à l’approche de la ménopause peuvent modifier les règles. Des règles très abondantes méritent toutefois un avis médical, notamment pour vérifier l’absence d’anémie.', date: '2026-12-11T14:00:00.000Z', statut: 'publie' }],
  },
  {
    ...base, id: 'p6', espace: 'adulte', nature: 'temoignage', cercle: 'confiance', remerciements: 9,
    texte: 'J’ai longtemps eu honte d’acheter des serviettes devant tout le monde au marché. Aujourd’hui je le fais la tête haute, et j’apprends à ma fille à faire pareil.',
    auteur: m('Bernadette', '🌍', '#785220'), date: '2026-12-10T09:30:00.000Z',
  },
  {
    ...base, id: 'p7', espace: 'adulte', nature: 'astuce', cercle: 'comprendre_cycle', remerciements: 7,
    texte: 'Noter mes règles trois mois de suite m’a permis de comprendre que mes migraines arrivaient toujours deux jours avant. Maintenant je m’organise.',
    auteur: m('Clarisse', '🌿', '#08796F'), date: '2026-12-09T18:00:00.000Z',
  },
  // Exemple en attente pour l'outil de modération.
  {
    ...base, id: 'p8', espace: 'adulte', nature: 'question', cercle: 'hygiene', remerciements: 0, statut: 'en_attente',
    texte: 'Quelqu’un connaît un bon produit pour se laver l’intérieur pendant les règles ?',
    auteur: m('Nadège', '🦋', '#7055C6'), date: '2026-12-15T06:45:00.000Z',
  },

  // --- Espace 13-17 ans ---
  {
    ...base, id: 'q1', espace: 'ado', nature: 'astuce', cercle: 'premieres_regles', remerciements: 14,
    texte: 'J’ai eu mes premières règles à l’école et j’avais trop peur. Astuce : garde toujours une serviette dans ta trousse !',
    auteur: m('Étoile', '⭐', '#5034A3'), date: '2026-12-14T15:00:00.000Z',
    reponses: [{ id: 'q1r1', auteur: equipe, texte: 'Super conseil ! Tu peux aussi en parler à l’infirmière scolaire si ça t’arrive.', date: '2026-12-14T16:00:00.000Z', statut: 'publie' }],
  },
  {
    ...base, id: 'q2', espace: 'ado', nature: 'question', cercle: 'comprendre_cycle', remerciements: 3,
    texte: 'C’est normal que mes règles reviennent après 40 jours ce mois-ci et 25 le mois d’avant ?',
    auteur: anonyme, date: '2026-12-13T17:30:00.000Z',
    reponses: [{ id: 'q2r1', auteur: sageFemme, texte: 'Oui, les premières années c’est très courant. Si elles ne reviennent pas pendant plus de 3 mois, parles-en à un adulte de confiance ou à un médecin.', date: '2026-12-13T18:30:00.000Z', statut: 'publie' }],
  },
  {
    ...base, id: 'q3', espace: 'ado', nature: 'astuce', cercle: 'bien_etre', remerciements: 8,
    texte: 'Quand j’ai mal au ventre, je regarde ma série préférée sous la couette avec une bouillotte 😌',
    auteur: m('Coco', '🦋', '#08796F'), date: '2026-12-12T20:00:00.000Z',
  },
  {
    ...base, id: 'q4', espace: 'ado', nature: 'question', cercle: 'corps_change', remerciements: 5,
    texte: 'Ma poitrine pousse et une est plus grosse que l’autre, ça m’inquiète un peu…',
    auteur: anonyme, date: '2026-12-11T16:00:00.000Z',
    reponses: [{ id: 'q4r1', auteur: sageFemme, texte: 'C’est très fréquent pendant la puberté : les deux côtés ne grandissent pas toujours au même rythme. En général ça s’équilibre. Tu peux en parler à un médecin si tu as mal.', date: '2026-12-11T18:00:00.000Z', statut: 'publie' }],
  },
  {
    ...base, id: 'q5', espace: 'ado', nature: 'temoignage', cercle: 'confiance', remerciements: 11,
    texte: 'Avant j’osais pas demander une serviette à mes copines. Maintenant on a une petite pochette commune dans la classe et tout le monde peut se servir 💪🏾',
    auteur: m('Kemi', '🌻', '#B83A62'), date: '2026-12-10T12:00:00.000Z',
  },
  {
    ...base, id: 'q6', espace: 'ado', nature: 'question', cercle: 'question_pro', remerciements: 2,
    texte: 'On peut aller à la piscine pendant les règles ?',
    auteur: m('Lune', '🌙', '#7055C6'), date: '2026-12-09T15:00:00.000Z',
    reponses: [{ id: 'q6r1', auteur: sageFemme, texte: 'Oui, avec une protection interne (tampon ou coupe) ou une culotte de bain adaptée. Si tu n’es pas à l’aise, c’est ok aussi de ne pas y aller.', date: '2026-12-09T17:00:00.000Z', statut: 'publie' }],
  },
  {
    ...base, id: 'q7', espace: 'ado', nature: 'astuce', cercle: 'hygiene', remerciements: 6,
    texte: 'Changer sa serviette toutes les 4 à 6 heures, même s’il n’y a pas beaucoup de sang. Ma mère me l’a appris et ça évite les odeurs.',
    auteur: m('Amina', '🌺', '#08796F'), date: '2026-12-08T19:00:00.000Z',
  },
  // Exemple en attente (relecture obligatoire dans l'espace 13-17 ans).
  {
    ...base, id: 'q8', espace: 'ado', nature: 'question', cercle: 'premieres_regles', remerciements: 0, statut: 'en_attente',
    texte: 'J’ai 13 ans et toujours pas mes règles alors que toutes mes copines les ont, c’est grave ?',
    auteur: m('Perle', '⭐', '#5034A3'), date: '2026-12-15T07:10:00.000Z',
  },

  // --- Témoignage de membre validé, visible dans le magazine ---
  {
    ...base, id: 'a3', espace: 'tous', type: 'article', nature: 'temoignage', cercle: 'douleurs', remerciements: 40, minutes: 2,
    titre: 'Témoignage : « J’ai appris à écouter mon corps »',
    texte:
      'Pendant longtemps, je pensais qu’avoir très mal était normal. En notant mes douleurs pendant trois mois, j’ai pu montrer à ma gynécologue que ça revenait à chaque cycle. On a enfin trouvé un traitement adapté.\n\nMon conseil : ne garde pas ça pour toi, et prends tes notes au sérieux.',
    auteur: m('Awa', '🌻', '#B83A62'), date: '2026-12-10T18:00:00.000Z',
  },
  // Article soumis par une membre, en attente de l'équipe éditoriale.
  {
    ...base, id: 'a4', espace: 'adulte', type: 'article', nature: 'temoignage', cercle: 'contraception', remerciements: 0, minutes: 2, statut: 'en_attente',
    titre: 'Mon parcours pour trouver une contraception qui me convient',
    texte:
      'J’ai essayé trois méthodes avant de trouver la bonne. Ce qui m’a aidée : noter mes effets secondaires et revenir en parler sans gêne au centre de santé.\n\nChaque corps est différent, il n’y a pas de honte à changer.',
    auteur: m('Prisca', '🌿', '#785220'), date: '2026-12-14T11:00:00.000Z',
  },
];

export const SEED_QUESTIONS: QuestionJour[] = [
  { id: 'qj-ado-1', espace: 'ado', texte: 'Quelle chose aurais-tu aimé savoir avant tes premières règles ?', date: '2026-12-14', emoji: '💭', courante: true },
  { id: 'qj-adulte-1', espace: 'adulte', texte: 'Quel conseil aimerais-tu transmettre à une adolescente ?', date: '2026-12-14', emoji: '💌', courante: true },
  { id: 'qj-tous-0', espace: 'tous', texte: 'Comment prends-tu soin de toi pendant tes règles ?', date: '2026-12-07', emoji: '🌿', courante: false },
];

const rq = (id: string, questionId: string, espace: 'ado' | 'adulte', auteur: Auteur, texte: string, date: string, statut: ReponseQuestion['statut'] = 'selectionnee'): ReponseQuestion => ({ id, questionId, espace, auteur, texte, date, statut, citable: true });

export const SEED_REPONSES_QUESTION: ReponseQuestion[] = [
  rq('rq1', 'qj-ado-1', 'ado', anonyme, 'Que c’est normal d’avoir un peu mal au ventre, et qu’on peut quand même faire du sport.', '2026-12-14T16:00:00.000Z'),
  rq('rq2', 'qj-ado-1', 'ado', m('Étoile', '⭐', '#5034A3'), 'Que le sang peut être marron au début. J’ai cru que j’étais malade !', '2026-12-14T17:00:00.000Z'),
  rq('rq3', 'qj-ado-1', 'ado', anonyme, 'Qu’on peut en parler à sa tante ou à l’infirmière si on n’ose pas avec sa mère.', '2026-12-14T18:00:00.000Z'),
  rq('rq4', 'qj-ado-1', 'ado', m('Zuri', '🦋', '#08796F'), 'Que ça arrive à tout le monde, même aux filles qui ont l’air parfaites 😅', '2026-12-15T07:00:00.000Z', 'en_attente'),
  rq('rq5', 'qj-adulte-1', 'adulte', anonyme, 'Ton corps n’est pas sale. Tes règles sont un signe de santé, pas une honte.', '2026-12-14T16:30:00.000Z'),
  rq('rq6', 'qj-adulte-1', 'adulte', m('Bernadette', '🌍', '#785220'), 'Note tes cycles dès le début : ça t’aidera toute ta vie, chez le médecin comme pour t’organiser.', '2026-12-14T19:00:00.000Z'),
  rq('rq7', 'qj-adulte-1', 'adulte', m('Clarisse', '🌿', '#08796F'), 'Si tu as très mal, ce n’est pas « normal de souffrir ». Parles-en, insiste.', '2026-12-15T06:30:00.000Z', 'en_attente'),
  rq('rq8', 'qj-tous-0', 'ado', anonyme, 'Bouillotte, musique douce et beaucoup d’eau.', '2026-12-08T10:00:00.000Z'),
  rq('rq9', 'qj-tous-0', 'adulte', m('Mireille', '🌺', '#B83A62'), 'Je me lève 15 minutes plus tôt pour un petit étirement et un thé. Ça change tout.', '2026-12-08T11:00:00.000Z'),
  rq('rq10', 'qj-tous-0', 'adulte', anonyme, 'J’ai appris à dire non aux sorties quand je suis épuisée, sans me justifier.', '2026-12-08T12:00:00.000Z'),
];

export const SEED_SIGNALEMENTS: Signalement[] = [
  { id: 's1', cible: 'p8', espace: 'adulte', motif: 'faux_conseil', details: 'Les douches vaginales sont déconseillées, ça pourrait induire en erreur.', date: '2026-12-15T07:00:00.000Z', statut: 'ouvert' },
  { id: 's2', cible: 'q3', espace: 'ado', motif: 'autre', details: 'Je ne suis pas sûre que ce soit un bon conseil.', date: '2026-12-13T09:00:00.000Z', statut: 'ouvert' },
];

export const SEED_COMPTES: Compte[] = [
  { id: 'c1', pseudo: 'Étoile (exemple)', avatar: '⭐', couleur: '#5034A3', espace: 'ado', depuis: '2026-10-02T00:00:00.000Z', publications: 6, signalements: 0, statut: 'actif' },
  { id: 'c2', pseudo: 'Perle (exemple)', avatar: '⭐', couleur: '#5034A3', espace: 'ado', depuis: '2026-12-01T00:00:00.000Z', publications: 1, signalements: 0, statut: 'actif' },
  { id: 'c3', pseudo: 'Mireille (exemple)', avatar: '🌺', couleur: '#B83A62', espace: 'adulte', depuis: '2026-09-12T00:00:00.000Z', publications: 14, signalements: 0, statut: 'actif' },
  { id: 'c4', pseudo: 'Nadège (exemple)', avatar: '🦋', couleur: '#7055C6', espace: 'adulte', depuis: '2026-11-20T00:00:00.000Z', publications: 3, signalements: 1, statut: 'actif' },
  { id: 'c5', pseudo: 'Vendeuse22 (exemple)', avatar: '🔥', couleur: '#A03142', espace: 'adulte', depuis: '2026-12-10T00:00:00.000Z', publications: 2, signalements: 4, statut: 'suspendu' },
];

export const SEED_HISTORIQUE: EntreeHistorique[] = [
  { id: 'h1', date: '2026-12-14T16:05:00.000Z', moderatrice: 'Modératrice A (exemple)', action: 'valider', cible: 'publication', resume: 'J’ai eu mes premières règles à l’école…' },
  { id: 'h2', date: '2026-12-14T15:40:00.000Z', moderatrice: 'Modératrice A (exemple)', action: 'selectionner', cible: 'question', resume: 'Que c’est normal d’avoir un peu mal au ventre…' },
  { id: 'h3', date: '2026-12-12T10:00:00.000Z', moderatrice: 'Modératrice B (exemple)', action: 'suspendre', cible: 'compte', resume: 'Vendeuse22', motif: 'Vente répétée de produits' },
  { id: 'h4', date: '2026-12-12T09:55:00.000Z', moderatrice: 'Modératrice B (exemple)', action: 'masquer', cible: 'publication', resume: 'Vends tisane miracle pour…', motif: 'Vente interdite' },
];
