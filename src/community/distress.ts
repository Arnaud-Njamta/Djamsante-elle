// Mots de détresse (C1), cherchés sur le téléphone, dans la communauté seulement : jamais dans le journal ni le ressenti.
// Liste PROVISOIRE, à valider par des professionnelles. Elle se trompe dans les deux sens : elle sert à montrer
// l'aide plus tôt et à retenir le message, jamais à garantir la sécurité ni à prévenir quelqu'un.
const QUI = "(?:il|ils|elle|elles|on|quelqu'un|(?:mon|ma|mes|un|une|le|la) [a-z-]+)";

const MOTIFS: RegExp[] = [
  // Idées noires, gestes contre soi
  /\b(?:veux|voudrais|envie de|prefere|vais|pense a) mourir\b(?! de (?:rire|faim|soif|chaud|froid|honte))/,
  /\bsuicid/,
  /\b(?:me|m'|se) tuer\b/,
  /\b(?:envie de|veux|vais) en finir\b|\bmettre fin a (?:mes|ses) jours\b/,
  /\b(?:plus|pas) (?:envie )?(?:de )?vivre\b/,
  /\b(?:envie de|veux|voudrais) disparaitre\b/,
  /\bme (?:faire du mal|scarifi|mutil)|\bme (?:coupe|couper|taillade|taillader) (?:les|le|la) (?:bras|veines|poignets?|cuisses?|jambes?|peau)\b/,
  // Violences
  /\b(?:me|m'a|m'ont) (?:frapp|cogn|gifl|bat(?:s|tu|tue|tent)?\b|tape(?:nt)?\b(?! (?:sur les nerfs|la tete)))/,
  /\bviol(?:s|e|ee|es|ees|er|ence|ences)?\b/,
  new RegExp(`\\b${QUI} (?:me touch|m'a touch|m'ont touch)`),
  /\bsans mon (?:accord|consentement)\b|\babus(?:e|er|ait|ee?) (?:de moi|sexuel)|\bagress(?:ee?|ion) sexuel/,
  new RegExp(`\\b${QUI} (?:me force|m'a forcee?|m'ont forcee?|m'oblige a coucher|me menace)`),
  /\bm(?:e|')? ?a? ?forcee?\b(?=.{0,30}\b(?:coucher|sexe|rapport|lit)\b)/,
  /\b(?:marier|mariage|mariee) (?:de )?force/,
  /\bpeur de (?:rentrer|lui|mon (?:mari|pere|oncle|copain|frere))\b/,
  // Anglais
  /\b(?:want|going) to die\b|\b(?:kill|hurt|harm|cut)(?:ing)? myself\b|\bend my life\b/,
  /\b(?:hits?|beats?|raped?|forced|forces|touch(?:es|ed)|threatens?) me\b(?! (?:deeply|so much))/,
];

const simplifie = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’`´]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ');

export function detecteDetresse(texte: string): boolean {
  // « Votre histoire me touche » : l'émotion devant un texte n'est pas une détresse.
  const t = simplifie(texte).replace(/\b(?:ton|ta|tes|votre|vos|son|mon|ce|cette|le|la|un|une) (?:message|histoire|temoignage|texte|mot|parcours|recit|publication|article)s? (?:me|m'a|m'ont) touch\w*/g, '');
  return MOTIFS.some((m) => m.test(t));
}
