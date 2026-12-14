// Réponses du mode guidé, reprises du prototype Canva. BROUILLONS à faire relire.
type L = { fr: string; en: string };
export type GuidedTopic = { id: string; question: L; answer: L; articleId?: string; aide?: boolean };

export const GUIDED: GuidedTopic[] = [
  {
    id: 'cycle-varie',
    question: { fr: 'Mon cycle varie', en: 'My cycle varies' },
    answer: {
      fr: 'La durée d’un cycle peut changer, surtout pendant l’adolescence. Depuis combien de temps observes-tu ces variations ? Noter les dates peut aider à en parler avec un professionnel si cela t’inquiète.',
      en: 'Cycle length can change, especially during adolescence. How long have you noticed these changes? Logging the dates can help you talk to a professional if it worries you.',
    },
    articleId: 'duree-cycle',
  },
  {
    id: 'douleurs',
    question: { fr: 'J’ai des douleurs', en: 'I have pain' },
    answer: {
      fr: 'Je suis désolée que ce soit inconfortable. La douleur perturbe-t-elle tes activités ? Si elle est intense, nouvelle ou persistante, un professionnel pourra t’aider à l’évaluer.',
      en: 'I am sorry it is uncomfortable. Does the pain disrupt your activities? If it is intense, new or lasting, a professional can help assess it.',
    },
    articleId: 'douleurs-quotidien',
  },
  {
    id: 'estimations',
    question: { fr: 'Comment marchent les estimations ?', en: 'How do the estimates work?' },
    answer: {
      fr: 'Une estimation est une fourchette calculée à partir de tes dates passées. Elle peut être imprécise : ce n’est jamais une certitude, et elle ne sert pas de méthode de contraception.',
      en: 'An estimate is a range calculated from your past dates. It may be inaccurate: it is never a certainty, and it is not a method of contraception.',
    },
  },
  {
    id: 'consulter',
    question: { fr: 'Quand consulter ?', en: 'When should I see someone?' },
    answer: {
      fr: 'Si une douleur est très forte, inhabituelle, s’aggrave ou t’empêche de vivre normalement, demande conseil à un professionnel de santé. En cas d’urgence, appelle le 112 ou le 1515.',
      en: 'If pain is very strong, unusual, getting worse or keeps you from living normally, ask a health professional. In an emergency, call 112 or 1515.',
    },
    aide: true,
  },
  {
    id: 'premieres',
    question: { fr: 'Mes premières règles', en: 'My first period' },
    answer: {
      fr: 'Les premières règles arrivent souvent entre 10 et 15 ans. Chaque corps a son rythme. Tu peux te préparer avec une petite trousse et en parler à une personne de confiance.',
      en: 'The first period often comes between 10 and 15. Every body has its own rhythm. You can get ready with a small kit and talk to someone you trust.',
    },
    articleId: 'premieres-regles',
  },
];
