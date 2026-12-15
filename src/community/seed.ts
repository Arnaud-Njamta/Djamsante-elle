// Contenus d'EXEMPLE pour la démonstration (auteurs fictifs). Ils disparaîtront avec le vrai serveur.
// Textes prudents, à relire par le comité médical comme tout contenu de santé.
import type { Publication } from './api.ts';

const R = (soutien: number, merci: number, moi_aussi: number) => ({ soutien, merci, moi_aussi });
const admin = { nom: 'Équipe DjamSanté', avatar: '💜', couleur: '#5034A3', role: 'admin' as const, anonyme: false };
const pro = { nom: 'Sage-femme (exemple)', avatar: '🩺', couleur: '#08796F', role: 'pro' as const, anonyme: false };

type Seed = Omit<Publication, 'mesReactions'>;

export const SEED_ARTICLES: Seed[] = [
  {
    id: 'a1', espace: 'tous', type: 'article', rubrique: 'douleurs', aLaUne: true, demo: true, statut: 'publie',
    titre: 'Douleurs de règles : quand faut-il consulter ?',
    texte:
      'Avoir un peu mal pendant les règles est fréquent. Mais une douleur qui t’empêche d’aller à l’école ou au travail, qui ne passe pas avec les moyens habituels, ou qui augmente d’un cycle à l’autre mérite un avis médical.\n\nNote tes douleurs dans l’application : le résumé t’aidera à en parler. Certaines maladies, comme l’endométriose, mettent souvent des années à être reconnues. En parler tôt, c’est gagner du temps.\n\nEn cas de douleur très forte avec malaise, fièvre ou saignement très abondant, appelle les urgences.',
    auteur: pro, date: '2026-12-14T08:00:00.000Z', minutes: 4, reactions: R(48, 31, 22), reponses: [],
  },
  {
    id: 'a2', espace: 'tous', type: 'article', rubrique: 'cycle', demo: true, statut: 'publie',
    titre: 'Cycle irrégulier à l’adolescence : ce qui est courant',
    texte:
      'Pendant les premières années, le cycle peut varier beaucoup : de 21 à 45 jours, parfois plus. Le corps apprend son rythme.\n\nCe qui doit faire consulter : pas de règles pendant plus de 3 mois, des règles qui durent plus de 7 jours, ou des saignements qui obligent à changer de protection toutes les heures.',
    auteur: admin, date: '2026-12-12T10:00:00.000Z', minutes: 3, reactions: R(25, 19, 30), reponses: [],
  },
  {
    id: 'a3', espace: 'tous', type: 'article', rubrique: 'bien_etre', demo: true, statut: 'publie',
    titre: 'Témoignage : « J’ai appris à écouter mon corps »',
    texte:
      'Pendant longtemps, je pensais qu’avoir très mal était normal. En notant mes douleurs pendant trois mois, j’ai pu montrer à ma gynécologue que ça revenait à chaque cycle. On a enfin trouvé un traitement adapté.\n\nMon conseil : ne garde pas ça pour toi, et prends tes notes au sérieux.',
    auteur: { nom: 'Awa (exemple)', avatar: '🌻', couleur: '#B83A62', role: 'membre', anonyme: false },
    date: '2026-12-10T18:00:00.000Z', minutes: 2, reactions: R(64, 40, 51), reponses: [],
  },
];

export const SEED_POSTS: Seed[] = [
  {
    id: 'p1', espace: 'adulte', type: 'publication', rubrique: 'astuces', demo: true, statut: 'publie',
    texte: 'Pour les crampes, une bouillotte sur le bas du ventre et une petite marche m’aident beaucoup. Et vous, qu’est-ce qui vous soulage ?',
    auteur: { nom: 'Mireille (exemple)', avatar: '🌺', couleur: '#B83A62', role: 'membre', anonyme: false },
    date: '2026-12-15T07:30:00.000Z', reactions: R(12, 8, 15),
    reponses: [
      { id: 'p1r1', auteur: { nom: null, avatar: '🌙', couleur: '#6B6580', role: 'membre', anonyme: true }, texte: 'Une tisane chaude et m’allonger sur le côté, jambes pliées.', date: '2026-12-15T08:10:00.000Z' },
      { id: 'p1r2', auteur: { nom: 'Sage-femme (exemple)', avatar: '🩺', couleur: '#08796F', role: 'pro', anonyme: false }, texte: 'La chaleur et le mouvement doux sont de bons réflexes. Si la douleur vous empêche de travailler, parlez-en à un professionnel.', date: '2026-12-15T09:00:00.000Z' },
    ],
  },
  {
    id: 'p2', espace: 'adulte', type: 'publication', rubrique: 'contraception', demo: true, statut: 'publie',
    texte: 'Depuis que j’ai un implant, mes règles sont devenues très irrégulières. Est-ce que d’autres ont vécu ça ?',
    auteur: { nom: null, avatar: '🌙', couleur: '#6B6580', role: 'membre', anonyme: true },
    date: '2026-12-14T19:00:00.000Z', reactions: R(6, 2, 18), reponses: [],
  },
  {
    id: 'p3', espace: 'adulte', type: 'publication', rubrique: 'bien_etre', demo: true, statut: 'publie',
    texte: 'Petit rappel bienveillant : se reposer pendant ses règles, ce n’est pas de la paresse. Prenez soin de vous aujourd’hui 💜',
    auteur: { nom: 'Équipe DjamSanté', avatar: '💜', couleur: '#5034A3', role: 'admin', anonyme: false },
    date: '2026-12-13T12:00:00.000Z', reactions: R(40, 22, 9), reponses: [],
  },
  {
    id: 'p4', espace: 'adulte', type: 'publication', rubrique: 'douleurs', demo: true, statut: 'publie',
    texte: 'On m’a enfin diagnostiqué une endométriose après 6 ans. Si vous avez très mal à chaque cycle, insistez auprès des médecins.',
    auteur: { nom: 'Solange (exemple)', avatar: '🌸', couleur: '#7055C6', role: 'membre', anonyme: false },
    date: '2026-12-12T16:20:00.000Z', reactions: R(55, 30, 27), reponses: [],
  },
  {
    id: 'q1', espace: 'ado', type: 'publication', rubrique: 'premieres_regles', demo: true, statut: 'publie',
    texte: 'J’ai eu mes premières règles à l’école et j’avais trop peur. Astuce : garde toujours une serviette dans ta trousse !',
    auteur: { nom: 'Étoile (exemple)', avatar: '⭐', couleur: '#5034A3', role: 'membre', anonyme: false },
    date: '2026-12-14T15:00:00.000Z', reactions: R(20, 14, 25),
    reponses: [{ id: 'q1r1', auteur: { nom: 'Équipe DjamSanté', avatar: '💜', couleur: '#5034A3', role: 'admin', anonyme: false }, texte: 'Super conseil ! Tu peux aussi en parler à l’infirmière scolaire si ça t’arrive.', date: '2026-12-14T16:00:00.000Z' }],
  },
  {
    id: 'q2', espace: 'ado', type: 'publication', rubrique: 'cycle', demo: true, statut: 'publie',
    texte: 'C’est normal que mes règles reviennent après 40 jours ce mois-ci et 25 le mois d’avant ?',
    auteur: { nom: null, avatar: '🌙', couleur: '#6B6580', role: 'membre', anonyme: true },
    date: '2026-12-13T17:30:00.000Z', reactions: R(9, 3, 21),
    reponses: [{ id: 'q2r1', auteur: { nom: 'Sage-femme (exemple)', avatar: '🩺', couleur: '#08796F', role: 'pro', anonyme: false }, texte: 'Oui, les premières années c’est très courant. Si elles ne reviennent pas pendant plus de 3 mois, parles-en à un adulte de confiance ou à un médecin.', date: '2026-12-13T18:30:00.000Z' }],
  },
  {
    id: 'q3', espace: 'ado', type: 'publication', rubrique: 'bien_etre', demo: true, statut: 'publie',
    texte: 'Quand j’ai mal au ventre, je regarde ma série préférée sous la couette avec une bouillotte 😌',
    auteur: { nom: 'Coco (exemple)', avatar: '🦋', couleur: '#08796F', role: 'membre', anonyme: false },
    date: '2026-12-12T20:00:00.000Z', reactions: R(17, 6, 19), reponses: [],
  },
];
