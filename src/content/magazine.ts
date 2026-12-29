// Magazine « À découvrir » (M13). Contenus d'EXEMPLE en français, à faire relire, signer et dater par le
// comité médical avant toute publication réelle. Pas de marque, pas de médicament avec dosage.
import { PUBLIQUE } from '../version.ts';

export type Format = 'dossier' | 'article' | 'interview' | 'infographie' | 'temoignage' | 'conseil';
export type Categorie = 'cycle' | 'sante' | 'corps' | 'bien_etre' | 'conseils' | 'societe';
export type Audience = 'tous' | 'ado' | 'adulte';
export type CoverArt = 'femme' | 'jeune' | 'duo' | 'motif';
export type Cover = { from: string; to: string; art: CoverArt; emoji?: string };

export type Bloc =
  | { t: 'p'; texte: string }
  | { t: 'h'; texte: string }
  | { t: 'retenir'; items: string[] }
  | { t: 'consulter'; items: string[] }
  | { t: 'bon'; texte: string }
  | { t: 'chiffres'; items: { valeur: string; label: string }[] }
  | { t: 'etapes'; items: { titre: string; texte: string }[] }
  | { t: 'qr'; q: string; r: string }
  | { t: 'citation'; texte: string; auteur: string };

export type MagItem = {
  id: string;
  format: Exclude<Format, 'dossier'>;
  categorie: Categorie;
  audience: Audience;
  titre: string;
  chapo: string;
  auteur: { nom: string; role: 'pro' | 'equipe'; fonction?: string };
  minutes: number;
  date: string;
  cover: Cover;
  blocs: Bloc[];
  une?: boolean;
  selection?: boolean;
};

export type Dossier = { id: string; titre: string; chapo: string; cover: Cover; items: string[]; audience: Audience };

const SF = { nom: 'Sage-femme (exemple)', role: 'pro' as const, fonction: 'Sage-femme' };
const EQ = { nom: 'Équipe DjamSanté (exemple)', role: 'equipe' as const };

export const MAGAZINE: MagItem[] = [
  {
    id: 'm-douleurs-consulter',
    format: 'article',
    categorie: 'sante',
    audience: 'tous',
    une: true,
    titre: 'Douleurs de règles : quand faut-il consulter ?',
    chapo: 'Avoir un peu mal est fréquent. Mais certaines douleurs méritent qu’on en parle, et vite.',
    auteur: SF,
    minutes: 5,
    date: '2026-12-14',
    cover: { from: '#5034A3', to: '#B83A62', art: 'femme' },
    blocs: [
      { t: 'p', texte: 'Pendant les règles, l’utérus se contracte pour évacuer sa muqueuse. Ces contractions peuvent provoquer des crampes dans le bas du ventre, le dos ou les cuisses. C’est courant, surtout les premiers jours.' },
      { t: 'h', texte: 'Ce qui soulage souvent' },
      { t: 'p', texte: 'La chaleur (bouillotte, bain chaud), le mouvement doux (marche, étirements), le repos et une bonne hydratation aident beaucoup de femmes. Un antidouleur courant peut être utile : demande conseil à une pharmacienne ou à une professionnelle de santé.' },
      { t: 'chiffres', items: [{ valeur: '1 sur 10', label: 'femme en âge d’avoir ses règles vit avec une endométriose (estimation OMS)' }, { valeur: 'Plusieurs années', label: 'c’est souvent le temps avant que le diagnostic soit posé' }] },
      { t: 'consulter', items: ['La douleur t’empêche d’aller à l’école ou au travail.', 'Elle ne passe pas avec les moyens habituels.', 'Elle augmente d’un cycle à l’autre.', 'Tu as aussi de la fièvre, des malaises ou des saignements très abondants.'] },
      { t: 'bon', texte: 'Note tes douleurs dans « Mon ressenti » : le résumé de tes cycles t’aidera à en parler précisément en consultation.' },
      { t: 'retenir', items: ['Avoir un peu mal est fréquent ; souffrir beaucoup ne doit pas être banalisé.', 'Chaleur, mouvement doux et repos soulagent souvent.', 'Une douleur qui empêche de vivre normalement mérite un avis médical.'] },
    ],
  },
  {
    id: 'm-cycle-phases',
    format: 'infographie',
    categorie: 'cycle',
    audience: 'tous',
    selection: true,
    titre: 'Le cycle menstruel en 4 phases',
    chapo: 'Ce qui se passe dans ton corps, semaine après semaine, en un coup d’œil.',
    auteur: EQ,
    minutes: 3,
    date: '2026-12-12',
    cover: { from: '#08796F', to: '#5034A3', art: 'motif', emoji: '🌙' },
    blocs: [
      { t: 'p', texte: 'Un cycle commence le premier jour des règles et se termine la veille des suivantes. Il dure en moyenne 28 jours chez l’adulte, mais tout ce qui va d’environ 21 à 35 jours est courant.' },
      {
        t: 'etapes',
        items: [
          { titre: 'Les règles', texte: 'La muqueuse de l’utérus s’évacue. Durée habituelle : 2 à 7 jours.' },
          { titre: 'La phase folliculaire', texte: 'Un ovule mûrit dans un ovaire, la muqueuse de l’utérus s’épaissit. Beaucoup se sentent plus énergiques.' },
          { titre: 'L’ovulation', texte: 'L’ovule est libéré, environ 14 jours avant les règles suivantes. C’est la période la plus fertile.' },
          { titre: 'La phase lutéale', texte: 'Le corps se prépare à une éventuelle grossesse. Sans fécondation, les hormones baissent et les règles arrivent. Fatigue, seins sensibles ou humeur changeante sont possibles.' },
        ],
      },
      { t: 'bon', texte: 'Ces repères sont des moyennes : chaque corps a son rythme. Les dates estimées dans l’application ne sont jamais une méthode de contraception.' },
    ],
  },
  {
    id: 'm-cycle-ado',
    format: 'article',
    categorie: 'cycle',
    audience: 'ado',
    selection: true,
    titre: 'Cycle irrégulier à l’adolescence : ce qui est courant',
    chapo: 'Les premières années, le corps apprend son rythme. Voici ce qui est normal, et ce qui ne l’est pas.',
    auteur: SF,
    minutes: 3,
    date: '2026-12-10',
    cover: { from: '#7055C6', to: '#B83A62', art: 'jeune' },
    blocs: [
      { t: 'p', texte: 'Pendant les deux à trois premières années après les premières règles, le cycle peut varier beaucoup : de 21 à 45 jours, parfois plus. C’est normal : les hormones se mettent en place.' },
      { t: 'p', texte: 'Tu peux avoir des règles courtes un mois et plus longues le suivant, ou sauter un mois. Noter tes dates t’aide à repérer ton propre rythme.' },
      { t: 'consulter', items: ['Pas de règles pendant plus de 3 mois.', 'Des règles qui durent plus de 7 jours.', 'Tu dois changer de protection toutes les heures.', 'Une douleur qui t’empêche d’aller en cours.'] },
      { t: 'retenir', items: ['Un cycle irrégulier est courant au début.', 'Note tes dates pour mieux te connaître.', 'En cas de doute, parles-en à un adulte de confiance ou à une professionnelle.'] },
    ],
  },
  {
    id: 'm-interview-infirmiere',
    format: 'interview',
    categorie: 'societe',
    audience: 'tous',
    selection: true,
    titre: '« Parler des règles à l’école, ça change tout »',
    chapo: 'Rencontre avec une infirmière scolaire qui organise des ateliers d’éducation menstruelle.',
    auteur: EQ,
    minutes: 4,
    date: '2026-12-08',
    cover: { from: '#135A56', to: '#08796F', art: 'duo' },
    blocs: [
      { t: 'p', texte: 'Dans son établissement, elle anime chaque trimestre des ateliers pour les élèves. Propos recueillis par l’équipe DjamSanté (interview d’exemple).' },
      { t: 'qr', q: 'Pourquoi en parler à l’école ?', r: 'Parce que beaucoup de filles ont leurs premières règles en classe, sans savoir ce qui leur arrive. Quand on en a parlé avant, la peur laisse place à la confiance.' },
      { t: 'qr', q: 'Quelles questions reviennent le plus ?', r: '« Est-ce que c’est normal d’avoir mal ? », « Combien de temps ça dure ? », « Est-ce que je peux faire du sport ? ». Et souvent : « Comment le dire à ma mère ? ».' },
      { t: 'citation', texte: 'Une fille qui comprend son corps ose demander de l’aide quand quelque chose ne va pas.', auteur: 'Infirmière scolaire (exemple)' },
      { t: 'qr', q: 'Un conseil pour les parents ?', r: 'Commencer tôt, avec des mots simples, et laisser la porte ouverte. Il n’y a pas de mauvaise question.' },
    ],
  },
  {
    id: 'm-trousse',
    format: 'conseil',
    categorie: 'conseils',
    audience: 'tous',
    titre: 'Préparer sa petite trousse de règles',
    chapo: 'Cinq choses à glisser dans son sac pour ne jamais être prise au dépourvu.',
    auteur: EQ,
    minutes: 2,
    date: '2026-12-06',
    cover: { from: '#B83A62', to: '#E07A9A', art: 'motif', emoji: '👜' },
    blocs: [
      { t: 'p', texte: 'Une petite pochette discrète suffit. Elle rassure, et elle peut aussi dépanner une amie.' },
      {
        t: 'etapes',
        items: [
          { titre: 'Deux ou trois protections', texte: 'Serviettes, tampons ou culotte de rechange, selon tes habitudes.' },
          { titre: 'Une culotte propre', texte: 'Pour te changer si besoin.' },
          { titre: 'Un petit sac', texte: 'Pour emballer une protection usagée quand il n’y a pas de poubelle.' },
          { titre: 'Des mouchoirs', texte: 'Toujours utiles.' },
          { titre: 'Une petite note', texte: 'Le numéro d’une personne de confiance à appeler si tu ne te sens pas bien.' },
        ],
      },
      { t: 'bon', texte: 'Change de serviette ou de tampon toutes les 4 à 6 heures, même si le flux est faible.' },
    ],
  },
  {
    id: 'm-endometriose',
    format: 'article',
    categorie: 'sante',
    audience: 'tous',
    titre: 'Endométriose : 5 idées reçues à oublier',
    chapo: 'Une maladie fréquente, encore trop souvent méconnue. Démêlons le vrai du faux.',
    auteur: SF,
    minutes: 4,
    date: '2026-12-04',
    cover: { from: '#A03142', to: '#5034A3', art: 'femme' },
    blocs: [
      { t: 'qr', q: '« Avoir très mal pendant les règles, c’est normal. »', r: 'Faux. Une douleur qui empêche de vivre normalement n’est pas « normale » et mérite d’être explorée.' },
      { t: 'qr', q: '« L’endométriose est rare. »', r: 'Faux. Elle concernerait environ une femme sur dix en âge d’avoir ses règles.' },
      { t: 'qr', q: '« C’est dans la tête. »', r: 'Faux. C’est une maladie réelle : un tissu semblable à la muqueuse de l’utérus se développe ailleurs, et provoque inflammation et douleurs.' },
      { t: 'qr', q: '« On ne peut rien faire. »', r: 'Faux. Des traitements existent pour soulager les douleurs et accompagner les projets de vie.' },
      { t: 'qr', q: '« Ça ne touche que les adultes. »', r: 'Faux. Les symptômes peuvent commencer dès l’adolescence.' },
      { t: 'retenir', items: ['Une douleur intense et répétée doit faire consulter.', 'Noter ses symptômes aide au diagnostic.', 'Tu n’as pas à souffrir en silence.'] },
    ],
  },
  {
    id: 'm-interview-contraception',
    format: 'interview',
    categorie: 'sante',
    audience: 'adulte',
    titre: 'Contraception : une gynécologue répond à vos questions',
    chapo: 'Effets sur les règles, oublis, changement de méthode : les réponses claires d’une spécialiste.',
    auteur: { nom: 'Gynécologue (exemple)', role: 'pro', fonction: 'Gynécologue' },
    minutes: 5,
    date: '2026-12-02',
    cover: { from: '#785220', to: '#B83A62', art: 'femme' },
    blocs: [
      { t: 'qr', q: 'Pourquoi mes règles ont changé avec ma contraception ?', r: 'Les méthodes hormonales modifient souvent le saignement : plus léger, irrégulier, parfois absent. C’est fréquent, mais cela mérite d’être discuté si cela vous gêne.' },
      { t: 'qr', q: 'Peut-on changer de méthode ?', r: 'Oui, à tout moment, avec l’accompagnement d’une professionnelle. Il n’y a pas de méthode idéale pour tout le monde.' },
      { t: 'bon', texte: 'Les dates estimées par l’application ne sont pas une méthode de contraception.' },
      { t: 'qr', q: 'Où se renseigner ?', r: 'Dans un centre de santé, auprès d’une sage-femme, d’un médecin ou d’une pharmacienne.' },
    ],
  },
  {
    id: 'm-sport',
    format: 'conseil',
    categorie: 'bien_etre',
    audience: 'tous',
    selection: true,
    titre: 'Bouger pendant ses règles : bonne ou mauvaise idée ?',
    chapo: 'Le mouvement doux peut soulager les crampes. À chacune de trouver son rythme.',
    auteur: SF,
    minutes: 3,
    date: '2026-11-30',
    cover: { from: '#08796F', to: '#5FD3C4', art: 'jeune' },
    blocs: [
      { t: 'p', texte: 'Marche, danse, étirements, yoga doux : bouger aide à détendre les muscles et peut atténuer les douleurs. Il n’y a aucune obligation : écoute ton corps.' },
      { t: 'etapes', items: [{ titre: 'Commencer doucement', texte: '10 minutes de marche suffisent.' }, { titre: 'S’hydrater', texte: 'Boire de l’eau régulièrement.' }, { titre: 'Choisir sa protection', texte: 'Celle avec laquelle tu te sens à l’aise pour bouger.' }] },
      { t: 'retenir', items: ['Bouger est possible et souvent bénéfique.', 'Le repos l’est aussi : à toi de choisir.'] },
    ],
  },
];

export const DOSSIERS: Dossier[] = [
  {
    id: 'd-cycle',
    titre: 'Tout savoir sur son cycle menstruel',
    chapo: 'Comprendre les phases, les variations et les signaux qui comptent.',
    cover: { from: '#5034A3', to: '#08796F', art: 'jeune' },
    items: ['m-cycle-phases', 'm-cycle-ado', 'm-douleurs-consulter'],
    audience: 'tous',
  },
  {
    id: 'd-tabou',
    titre: 'Briser le tabou des règles',
    chapo: 'En parler à l’école, en famille et entre amies : des voix qui changent les choses.',
    cover: { from: '#B83A62', to: '#7055C6', art: 'duo' },
    items: ['m-interview-infirmiere', 'm-endometriose', 'm-trousse'],
    audience: 'tous',
  },
];

export const magazineById = (id: string) => MAGAZINE.find((m) => m.id === id);
export const dossierById = (id: string) => DOSSIERS.find((d) => d.id === id);
export const dossierOf = (itemId: string) => DOSSIERS.find((d) => d.items.includes(itemId));

/** Contenus adaptés au profil : les contenus « adultes » ne sont montrés qu'aux adultes identifiées. */
export function visibleMagazine(adulte: boolean) {
  // Contenus d'exemple : aucun dans la version des magasins, tant que le comité médical n'a rien signé.
  return PUBLIQUE ? [] : MAGAZINE.filter((m) => m.audience !== 'adulte' || adulte);
}
