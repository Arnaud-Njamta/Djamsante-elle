// Numéros d'aide au Cameroun. Chacun porte sa source et la date de vérification.
// Vérifié par recherche sur ces sites, PAS par un appel : l'équipe doit appeler chaque numéro avant la mise en ligne.
export type Numero = { num: string; nom: 'police' | 'gendarmerie' | 'medical' | 'pompiers' | 'enfants' | 'droits' | 'urgences'; source: string; verifie: string };

export const NUMEROS: Numero[] = [
  { num: '117', nom: 'police', source: 'https://minproff.gov.cm/en/home/', verifie: '2026-12-29' },
  { num: '119', nom: 'medical', source: 'https://voyage.gc.ca/fr/assistance/ambassades-consulats/cameroun', verifie: '2026-12-29' },
  { num: '118', nom: 'pompiers', source: 'https://voyage.gc.ca/fr/assistance/ambassades-consulats/cameroun', verifie: '2026-12-29' },
  { num: '113', nom: 'gendarmerie', source: 'https://minproff.gov.cm/en/home/', verifie: '2026-12-29' },
  { num: '116', nom: 'enfants', source: 'https://minproff.gov.cm/en/home/', verifie: '2026-12-29' },
  { num: '1523', nom: 'droits', source: 'https://cdhc.cm/la-cdhc-lance-un-numero-vert/', verifie: '2026-12-29' },
  // Le 112 n'a été trouvé que dans des sources non officielles : il reste en dernier.
  { num: '112', nom: 'urgences', source: 'https://fr.wikipedia.org/wiki/Num%C3%A9ro_d%27appel_d%27urgence', verifie: '2026-12-29' },
];
