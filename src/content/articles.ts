// Articles de départ. BROUILLONS : chaque article doit être relu, signé et daté par une
// professionnelle de santé avant publication (section 5). Pas de marque, pas de médicament avec dosage.
import type { TypeProfil } from '../domain/profile.ts';

export type Theme = 'premieres_regles' | 'cycle' | 'douleurs' | 'hygiene' | 'sante' | 'bien_etre' | 'parent';
type L = { fr: string; en: string };

export type Article = {
  id: string;
  theme: Theme;
  profils: TypeProfil[];
  minutes: number;
  titre: L;
  resume: L;
  corps: { fr: string[]; en: string[] };
  aRetenir: { fr: string[]; en: string[] };
  relecture: { par: string; le: string } | null; // null = brouillon
};

export const THEMES: Record<Theme, L> = {
  premieres_regles: { fr: 'Premières règles', en: 'First period' },
  cycle: { fr: 'Cycle', en: 'Cycle' },
  douleurs: { fr: 'Douleurs', en: 'Pain' },
  hygiene: { fr: 'Hygiène', en: 'Hygiene' },
  sante: { fr: 'Santé', en: 'Health' },
  bien_etre: { fr: 'Bien-être', en: 'Well-being' },
  parent: { fr: 'Parents', en: 'Parents' },
};

const ALL: TypeProfil[] = ['avant_regles', 'adolescente', 'adulte', 'neutre'];

export const ARTICLES: Article[] = [
  {
    id: 'premieres-regles',
    theme: 'premieres_regles',
    profils: ['avant_regles', 'adolescente', 'neutre'],
    minutes: 4,
    titre: { fr: 'Les premières règles : à quoi s’attendre ?', en: 'Your first period: what to expect?' },
    resume: { fr: 'Un guide doux pour se préparer et poser ses questions.', en: 'A gentle guide to get ready and ask your questions.' },
    corps: {
      fr: [
        'Les règles sont un écoulement de sang par le vagin, qui revient à peu près chaque mois. Elles montrent que le corps grandit : ce n’est ni sale, ni une maladie.',
        'Les premières règles arrivent souvent entre 10 et 15 ans, parfois un peu avant ou après. Chaque corps a son rythme. Quelques mois avant, on remarque souvent des pertes blanches dans la culotte.',
        'Les premières fois, le sang peut être rouge, brun ou rosé, et la quantité est souvent faible. Les règles durent en général de 3 à 7 jours.',
        'Pendant les premières années, les cycles sont souvent irréguliers : c’est fréquent. Tu peux garder une protection dans ton sac pour être tranquille.',
      ],
      en: [
        'A period is blood flowing from the vagina, coming back about once a month. It shows the body is growing: it is not dirty and it is not an illness.',
        'The first period often comes between 10 and 15, sometimes a little earlier or later. Every body has its own rhythm. A few months before, you may notice white discharge in your underwear.',
        'At first, the blood can be red, brown or pinkish, and the amount is often small. A period usually lasts 3 to 7 days.',
        'In the first years, cycles are often irregular: that is common. You can keep a pad in your bag to feel at ease.',
      ],
    },
    aRetenir: {
      fr: ['Chaque corps a son rythme.', 'Des cycles irréguliers sont fréquents au début.', 'Tu peux en parler à une personne de confiance.'],
      en: ['Every body has its own rhythm.', 'Irregular cycles are common at first.', 'You can talk about it with someone you trust.'],
    },
    relecture: null,
  },
  {
    id: 'reconnaitre-regles',
    theme: 'premieres_regles',
    profils: ['avant_regles', 'neutre'],
    minutes: 3,
    titre: { fr: 'Comment savoir si j’ai eu mes règles ?', en: 'How do I know if I had my period?' },
    resume: { fr: 'Les signes qui permettent de les reconnaître.', en: 'The signs that help you recognise it.' },
    corps: {
      fr: [
        'Les règles, c’est du sang qui sort par le vagin pendant plusieurs jours. Tu peux voir une tache rouge ou brune dans ta culotte ou sur le papier toilette.',
        'Des pertes blanches ou transparentes ne sont pas des règles : elles sont normales et protègent le vagin.',
        'Si tu as un doute, tu peux en parler à une personne de confiance, à l’infirmière de l’école ou à un professionnel de santé.',
      ],
      en: [
        'A period is blood coming out of the vagina for several days. You may see a red or brown stain in your underwear or on toilet paper.',
        'White or clear discharge is not a period: it is normal and protects the vagina.',
        'If you are unsure, you can talk to someone you trust, the school nurse or a health professional.',
      ],
    },
    aRetenir: {
      fr: ['Du sang pendant plusieurs jours : ce sont les règles.', 'Les pertes blanches sont normales.'],
      en: ['Blood for several days: that is a period.', 'White discharge is normal.'],
    },
    relecture: null,
  },
  {
    id: 'phases-cycle',
    theme: 'cycle',
    profils: ['adolescente', 'adulte', 'neutre'],
    minutes: 4,
    titre: { fr: 'Les phases du cycle, simplement', en: 'The phases of the cycle, simply' },
    resume: { fr: 'Les changements courants, sans calendrier rigide.', en: 'Common changes, without a rigid calendar.' },
    corps: {
      fr: [
        'Un cycle commence le premier jour des règles et s’arrête la veille des règles suivantes.',
        'Chez l’adulte, un cycle dure souvent entre 24 et 38 jours. Chez l’adolescente, il peut varier davantage. La durée peut changer d’un mois à l’autre.',
        'Au fil du cycle, l’énergie, l’humeur, la peau ou l’appétit peuvent changer. Noter ce que tu ressens aide à repérer ton propre rythme.',
      ],
      en: [
        'A cycle starts on the first day of a period and ends the day before the next period.',
        'In adults, a cycle often lasts between 24 and 38 days. In teenagers, it can vary more. The length may change from month to month.',
        'Through the cycle, energy, mood, skin or appetite may change. Logging how you feel helps you notice your own rhythm.',
      ],
    },
    aRetenir: {
      fr: ['Le cycle se compte du premier jour des règles.', 'Sa durée peut varier.'],
      en: ['The cycle counts from the first day of a period.', 'Its length can vary.'],
    },
    relecture: null,
  },
  {
    id: 'duree-cycle',
    theme: 'cycle',
    profils: ['adolescente', 'adulte'],
    minutes: 3,
    titre: { fr: 'Pourquoi la durée d’un cycle peut varier ?', en: 'Why can cycle length vary?' },
    resume: { fr: 'Des explications simples, sans inquiétude inutile.', en: 'Simple explanations, without needless worry.' },
    corps: {
      fr: [
        'Le stress, la fatigue, un voyage, une maladie passagère, un changement de poids ou beaucoup de sport peuvent décaler les règles.',
        'À l’adolescence, le corps met souvent plusieurs années à trouver un rythme régulier.',
        'Si tes cycles sont très courts ou très longs plusieurs fois de suite, ou si tes règles s’arrêtent pendant plus de trois mois, parles-en à un professionnel de santé.',
      ],
      en: [
        'Stress, tiredness, travel, a short illness, weight change or a lot of sport can shift your period.',
        'In adolescence, the body often takes several years to find a regular rhythm.',
        'If your cycles are very short or very long several times in a row, or if your period stops for more than three months, talk to a health professional.',
      ],
    },
    aRetenir: {
      fr: ['Un cycle décalé de temps en temps est fréquent.', 'Des changements répétés méritent un avis.'],
      en: ['An occasional shifted cycle is common.', 'Repeated changes deserve advice.'],
    },
    relecture: null,
  },
  {
    id: 'douleurs-quotidien',
    theme: 'douleurs',
    profils: ['adolescente', 'adulte'],
    minutes: 4,
    titre: { fr: 'Quand les douleurs gênent le quotidien', en: 'When pain gets in the way of daily life' },
    resume: { fr: 'Observer, se soulager et savoir quand consulter.', en: 'Observe, find relief and know when to seek advice.' },
    corps: {
      fr: [
        'Beaucoup de filles et de femmes ont mal au bas du ventre ou au dos au début des règles. Une douleur qui passe vite est fréquente.',
        'Pour se soulager : de la chaleur sur le ventre, du repos, boire de l’eau, bouger doucement. Pour un médicament, demande conseil à un pharmacien ou à un professionnel de santé.',
        'Une douleur qui t’empêche d’aller à l’école ou au travail n’est pas « normale à supporter ». Note-la dans ton journal et parles-en à un professionnel de santé.',
      ],
      en: [
        'Many girls and women have pain in the lower belly or back at the start of their period. Pain that passes quickly is common.',
        'For relief: warmth on the belly, rest, drinking water, moving gently. For medicine, ask a pharmacist or a health professional.',
        'Pain that keeps you from school or work is not something you just have to put up with. Log it in your journal and talk to a health professional.',
      ],
    },
    aRetenir: {
      fr: ['Une douleur qui t’arrête mérite un avis.', 'Le journal aide à en parler.'],
      en: ['Pain that stops you deserves advice.', 'The journal helps you talk about it.'],
    },
    relecture: null,
  },
  {
    id: 'protections',
    theme: 'hygiene',
    profils: ALL,
    minutes: 4,
    titre: { fr: 'Choisir une protection menstruelle', en: 'Choosing period protection' },
    resume: { fr: 'Serviettes jetables ou lavables, et conseils pratiques.', en: 'Disposable or washable pads, and practical tips.' },
    corps: {
      fr: [
        'Il existe des serviettes jetables, des serviettes lavables en tissu, des culottes menstruelles, des tampons et des coupes. Aucune n’est meilleure pour tout le monde.',
        'Les protections lavables coûtent moins cher sur la durée. Lave-les à l’eau froide puis au savon, et fais-les sécher au soleil si possible.',
        'Change de protection plusieurs fois par jour, et lave-toi les mains avant et après.',
      ],
      en: [
        'There are disposable pads, washable cloth pads, period underwear, tampons and cups. None is best for everyone.',
        'Washable protection costs less over time. Rinse in cold water, then wash with soap, and dry in the sun if you can.',
        'Change protection several times a day, and wash your hands before and after.',
      ],
    },
    aRetenir: {
      fr: ['Lavable ou jetable : choisis ce qui te convient.', 'Changer souvent, se laver les mains.'],
      en: ['Washable or disposable: choose what suits you.', 'Change often, wash your hands.'],
    },
    relecture: null,
  },
  {
    id: 'regles-abondantes',
    theme: 'sante',
    profils: ['adolescente', 'adulte'],
    minutes: 3,
    titre: { fr: 'Règles abondantes : quand en parler ?', en: 'Heavy periods: when to talk about it?' },
    resume: { fr: 'Repérer ce qui mérite un avis professionnel.', en: 'Notice what deserves professional advice.' },
    corps: {
      fr: [
        'Des règles sont dites abondantes quand il faut changer de protection très souvent, quand elles débordent la nuit, ou quand elles durent plus de 7 à 8 jours.',
        'Des règles très abondantes peuvent fatiguer. Si tu te sens faible, essoufflée ou si la tête te tourne, demande de l’aide rapidement.',
        'Noter le flux de chaque jour dans ton calendrier aide le professionnel de santé à comprendre ta situation.',
      ],
      en: [
        'A period is called heavy when you must change protection very often, when it leaks at night, or when it lasts more than 7 to 8 days.',
        'Very heavy periods can be tiring. If you feel weak, out of breath or dizzy, ask for help quickly.',
        'Logging your daily flow in the calendar helps a health professional understand your situation.',
      ],
    },
    aRetenir: {
      fr: ['Vertiges et saignements très abondants : demande de l’aide.', 'Note ton flux jour par jour.'],
      en: ['Dizziness with very heavy bleeding: ask for help.', 'Log your flow day by day.'],
    },
    relecture: null,
  },
  {
    id: 'bien-etre',
    theme: 'bien_etre',
    profils: ALL,
    minutes: 3,
    titre: { fr: 'Prendre soin de soi pendant les règles', en: 'Taking care of yourself during your period' },
    resume: { fr: 'Petits gestes pour se sentir mieux.', en: 'Small things to feel better.' },
    corps: {
      fr: [
        'Bien dormir, boire de l’eau et manger des repas variés aide le corps pendant les règles.',
        'Tu peux continuer à aller à l’école, faire du sport, te laver et vivre normalement.',
        'Si tu te sens triste ou à bout plusieurs jours de suite, parles-en à quelqu’un de confiance.',
      ],
      en: [
        'Sleeping well, drinking water and eating varied meals helps the body during your period.',
        'You can keep going to school, doing sport, washing and living normally.',
        'If you feel sad or exhausted several days in a row, talk to someone you trust.',
      ],
    },
    aRetenir: {
      fr: ['Les règles ne t’empêchent pas de vivre normalement.'],
      en: ['Your period does not stop you from living normally.'],
    },
    relecture: null,
  },
  {
    id: 'parler-puberte',
    theme: 'parent',
    profils: ALL,
    minutes: 4,
    titre: { fr: 'Parler de la puberté avec sa fille', en: 'Talking about puberty with your daughter' },
    resume: { fr: 'Choisir un moment calme et écouter.', en: 'Choose a calm moment and listen.' },
    corps: {
      fr: [
        'Choisissez un moment calme, sans pression, par exemple pendant une activité faite ensemble.',
        'Expliquez simplement que les règles sont normales et que chaque corps évolue à son rythme. Répondez aux questions sans gêne, et dites-le si vous ne savez pas.',
        'Respectez son intimité : son suivi lui appartient. Proposez-lui une personne de confiance à qui parler si elle préfère.',
      ],
      en: [
        'Choose a calm moment without pressure, for example during an activity you share.',
        'Explain simply that periods are normal and that every body grows at its own pace. Answer questions without embarrassment, and say so if you do not know.',
        'Respect her privacy: her tracking belongs to her. Suggest a trusted person she can talk to if she prefers.',
      ],
    },
    aRetenir: {
      fr: ['Écouter plus que parler.', 'Respecter son intimité.'],
      en: ['Listen more than you talk.', 'Respect her privacy.'],
    },
    relecture: null,
  },
  {
    id: 'preparer-premieres-regles',
    theme: 'parent',
    profils: ALL,
    minutes: 3,
    titre: { fr: 'Préparer les premières règles', en: 'Getting ready for the first period' },
    resume: { fr: 'Protections, trousse et personne de confiance.', en: 'Protection, a small kit and a trusted person.' },
    corps: {
      fr: [
        'Avant les premières règles, montrez les différentes protections et laissez-la choisir.',
        'Une petite trousse dans le sac d’école (protection, culotte de rechange, sachet) rassure.',
        'Dites-lui qu’elle peut venir vous voir, ou voir une autre personne de confiance, à tout moment.',
      ],
      en: [
        'Before the first period, show the different kinds of protection and let her choose.',
        'A small kit in the school bag (pad, spare underwear, bag) is reassuring.',
        'Tell her she can come to you, or another trusted person, at any time.',
      ],
    },
    aRetenir: { fr: ['Une trousse prête rassure.'], en: ['A ready kit is reassuring.'] },
    relecture: null,
  },
];

export const articleById = (id: string) => ARTICLES.find((a) => a.id === id);
