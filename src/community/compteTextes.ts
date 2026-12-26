// Textes montrés avant de confirmer le code de récupération. Brouillons à relire, FR et EN.
// Changer le sens des conséquences demande une nouvelle version : le serveur enregistre celle qui a été acceptée.
export const VERSION_CONSEQUENCES = 'v1';

export const TEXTES_COMPTE = {
  fr: {
    titre: 'Note ton code de récupération',
    role: 'Il sert à retrouver ton compte de communauté sur un autre téléphone.',
    consequences: [
      'Si tu perds ton téléphone et ce code, ton compte de communauté est perdu pour toujours.',
      'Personne ne peut le retrouver pour toi, même pas notre équipe.',
      'Une personne qui a ce code peut prendre ton compte. Garde-le dans un endroit sûr, sur papier.',
      'Il n’ouvre ni tes données de santé, ni ton journal. Ta phrase de 12 mots est autre chose.',
    ],
    accepter: 'J’ai compris et j’ai noté mon code',
    verifier: 'Pour vérifier, tape ces deux groupes de ton code.',
    renouveler: 'Dès que tu confirmes ce nouveau code, l’ancien ne marche plus.',
  },
  en: {
    titre: 'Write down your recovery code',
    role: 'It lets you get your community account back on another phone.',
    consequences: [
      'If you lose both your phone and this code, your community account is lost forever.',
      'Nobody can get it back for you, not even our team.',
      'Anyone who has this code can take over your account. Keep it somewhere safe, on paper.',
      'It does not open your health data or your diary. Your 12-word phrase is something else.',
    ],
    accepter: 'I understand and I have written down my code',
    verifier: 'To check, type these two groups from your code.',
    renouveler: 'As soon as you confirm this new code, the old one stops working.',
  },
} as const;
