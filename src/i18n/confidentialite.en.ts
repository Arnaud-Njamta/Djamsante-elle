import type { confidentialiteFr } from './confidentialite.fr.ts';

export const confidentialiteEn: typeof confidentialiteFr = {
  bouton: 'Privacy',
  titre: 'Your data belongs to you',
  intro: 'Here is what the app keeps, where, and what leaves it.',
  parties: [
    { icone: 'smartphone', titre: 'Your tracking stays on this phone', texte: 'Your periods, feelings, journal and settings are stored only here, in an encrypted database. The team cannot read them. There are no ads and no analytics.' },
    { icone: 'lock', titre: 'Your code protects access', texte: 'Nobody can recover your code for you. Without your code or your backup phrase, your data is lost.' },
    { icone: 'bell', titre: 'Your reminders are created here', texte: 'They do not go through any server. You choose whether their text mentions the cycle or stays neutral.' },
    { icone: 'share', titre: 'What you share yourself', texte: 'An export or a summary leaves this protection as soon as you send it. The app no longer encrypts it.' },
    { icone: 'trash-2', titre: 'You can erase everything', texte: 'In Profile, “Erase” deletes the tracking, the journal and the code on this phone. It cannot be undone.' },
    { icone: 'heart', titre: 'This is not medical advice', texte: 'Dates are estimates. They must not be used to avoid pregnancy or to make a diagnosis.' },
  ],
  enLigne: { icone: 'users', titre: 'The community is separate', texte: 'The server keeps your nickname, favourite topics, texts, reactions and reports. It never receives your tracking. “Delete my online account” erases all of it.' },
};
