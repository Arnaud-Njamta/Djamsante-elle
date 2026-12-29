// « Le savais-tu ? » : un fait par jour. BROUILLONS à faire relire par le comité médical, comme les articles.
import { toDayNumber, type CivilDate } from '../domain/dates.ts';
import type { Phase } from '../domain/phases.ts';
import type { TypeProfil } from '../domain/profile.ts';

export type Fait = { id: string; fr: string; en: string; article?: string; phase?: Phase; pour?: TypeProfil[] };

const REGLEES: TypeProfil[] = ['adolescente', 'adulte', 'neutre'];
export const FAITS: Fait[] = [
  { id: 'nourriture', fr: 'Tu peux cuisiner pendant tes règles. Elles ne gâtent ni la sauce, ni les plantes.', en: 'You can cook during your period. It spoils neither food nor plants.' },
  { id: 'sang', fr: 'Le sang des règles n’est pas sale. C’est du sang et un peu de la muqueuse qui tapisse l’utérus.', en: 'Period blood is not dirty. It is blood and some of the lining of the womb.', article: 'premieres-regles' },
  { id: 'laver', fr: 'Le vagin se nettoie tout seul. De l’eau à l’extérieur suffit.', en: 'The vagina cleans itself. Water on the outside is enough.', article: 'protections' },
  { id: 'vingt-huit', fr: 'Le cycle de 28 jours est une moyenne. Le tien peut être plus court ou plus long.', en: 'The 28-day cycle is an average. Yours may be shorter or longer.', article: 'duree-cycle' },
  { id: 'tampon', fr: 'Utiliser un tampon ne dit rien de la virginité.', en: 'Using a tampon says nothing about virginity.', article: 'protections' },
  { id: 'serviette-lavable', fr: 'Une serviette lavable se lave au savon, puis sèche complètement. Le soleil est idéal.', en: 'A washable pad is washed with soap, then dried completely. Sunlight is ideal.', article: 'protections' },
  { id: 'non', fr: 'Tu peux dire oui, puis changer d’avis. Un oui peut toujours s’arrêter.', en: 'You can say yes, then change your mind. A yes can always stop.' },
  { id: 'ecole', fr: 'Une douleur qui empêche d’aller à l’école ou au travail mérite d’être prise au sérieux.', en: 'Pain that keeps you from school or work deserves to be taken seriously.', article: 'douleurs-quotidien' },
  { id: 'pertes', fr: 'Des pertes claires entre les règles sont habituelles. Une odeur forte, des démangeaisons ou une couleur inhabituelle méritent un avis.', en: 'Clear discharge between periods is usual. A strong smell, itching or an unusual colour deserves advice.' },
  { id: 'fer', fr: 'Haricots, légumes verts, poisson et viande apportent du fer. Une orange ou une goyave aide le corps à l’absorber.', en: 'Beans, green vegetables, fish and meat provide iron. An orange or a guava helps the body absorb it.', article: 'bien-etre' },
  { id: 'the', fr: 'Le thé et le café pendant le repas freinent l’absorption du fer. Mieux vaut les boire plus tard.', en: 'Tea and coffee with a meal slow down iron absorption. It is better to drink them later.' },
  { id: 'garcons', fr: 'Les garçons gagnent aussi à comprendre les règles. En parler enlève la honte.', en: 'Boys benefit from understanding periods too. Talking about it removes the shame.' },
  { id: 'decalage', pour: REGLEES, fr: 'Stress, voyage, maladie ou manque de sommeil peuvent décaler les règles.', en: 'Stress, travel, illness or lack of sleep can shift your period.', article: 'duree-cycle' },
  { id: 'variation', pour: REGLEES, fr: 'Quelques jours d’écart d’un cycle à l’autre, c’est courant.', en: 'A few days’ difference between cycles is common.', article: 'duree-cycle' },
  { id: 'grossesse-regles', pour: ['adulte'], fr: 'Une grossesse reste possible après un rapport pendant les règles, même si c’est moins fréquent.', en: 'Pregnancy is still possible after sex during your period, even if it is less common.' },
  { id: 'endometriose', pour: ['adulte'], fr: 'L’endométriose touche environ une femme sur dix en âge d’avoir des enfants. Des règles très douloureuses méritent un avis.', en: 'Endometriosis affects about one in ten women of childbearing age. Very painful periods deserve medical advice.', article: 'douleurs-quotidien' },
  { id: 'seins', pour: ['adulte'], fr: 'Une boule, un creux ou un écoulement au sein ? Montre-le sans attendre, même sans douleur.', en: 'A lump, a dimple or discharge from a breast? Have it checked soon, even without pain.' },
  { id: 'chaleur', phase: 'regles', pour: REGLEES, fr: 'Une bouillotte ou un linge tiède sur le ventre peut soulager les crampes. Vérifie qu’il ne brûle pas.', en: 'A hot water bottle or a warm cloth on the belly can ease cramps. Check it is not too hot.', article: 'douleurs-quotidien' },
  { id: 'changer', phase: 'regles', pour: REGLEES, fr: 'Une serviette se change plusieurs fois par jour. Un tampon ne se garde jamais plus de 8 heures.', en: 'Change a pad several times a day. Never keep a tampon in for more than 8 hours.', article: 'protections' },
  { id: 'bouger', phase: 'regles', pour: REGLEES, fr: 'Marcher ou s’étirer doucement soulage certaines personnes pendant les règles. Se reposer aussi.', en: 'Walking or gentle stretching helps some people during their period. So does resting.' },
  { id: 'elan', phase: 'folliculaire', pour: REGLEES, fr: 'Après les règles, certaines se sentent plus en forme. Note-le : tu verras si c’est ton cas.', en: 'After their period, some feel more energetic. Note it: you will see if that is you.', article: 'phases-cycle' },
  { id: 'glaire', phase: 'ovulation', pour: REGLEES, fr: 'Autour de l’ovulation, les pertes deviennent souvent plus transparentes et élastiques.', en: 'Around ovulation, discharge often becomes clearer and stretchier.', article: 'phases-cycle' },
  { id: 'temperature', phase: 'luteale', pour: REGLEES, fr: 'Après l’ovulation, la température du corps monte de quelques dixièmes de degré.', en: 'After ovulation, body temperature rises by a few tenths of a degree.', article: 'phases-cycle' },
  { id: 'seins-tendus', phase: 'premenstruelle', pour: REGLEES, fr: 'Des seins tendus juste avant les règles, c’est fréquent. Cela passe souvent avec leur arrivée.', en: 'Tender breasts just before a period are common. It often eases when the period starts.', article: 'phases-cycle' },
];

/** Même fait toute la journée, un autre le lendemain. */
export function faitDuJour(date: CivilDate, phase: Phase | null, type: TypeProfil): Fait {
  const choix = FAITS.filter((f) => (!f.pour || f.pour.includes(type)) && (!f.phase || f.phase === phase));
  return choix[toDayNumber(date) % choix.length];
}
