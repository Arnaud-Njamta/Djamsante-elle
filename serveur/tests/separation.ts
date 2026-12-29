// Suit les imports à partir des fichiers donnés, et liste ce qui franchit la barrière.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

/** Seuls fichiers de l'application que le serveur peut partager : des règles sans données ni appareil. */
const PARTAGES = ['src/community/moderation.ts', 'src/community/distress.ts'];
const PAQUETS = ['fastify', 'pg'];

const lister = (d: string): string[] =>
  existsSync(d) ? readdirSync(d, { recursive: true, encoding: 'utf8' }).map((f) => join(d, f)).filter((f) => /\.tsx?$/.test(f) && statSync(f).isFile()) : [];
const imports = (f: string) => ts.preProcessFile(readFileSync(f, 'utf8'), true, true).importedFiles.map((i) => i.fileName);
const court = (racine: string, f: string) => relative(racine, f).split(sep).join('/');

export function ecartsServeur(racine: string): string[] {
  const ecarts: string[] = [];
  const vus = new Set<string>();
  const file = lister(join(racine, 'serveur/src'));
  for (let f = file.pop(); f; f = file.pop()) {
    if (vus.has(f)) continue;
    vus.add(f);
    for (const i of imports(f)) {
      if (i.startsWith('node:') || PAQUETS.includes(i)) continue;
      const cible = court(racine, resolve(dirname(f), i));
      if (!i.startsWith('.') || !(cible.startsWith('serveur/src/') || PARTAGES.includes(cible))) ecarts.push(`${court(racine, f)} → ${i.startsWith('.') ? cible : i}`);
      else file.push(resolve(dirname(f), i));
    }
  }
  return ecarts;
}

export function ecartsApplication(racine: string): string[] {
  return lister(join(racine, 'src')).flatMap((f) => imports(f).filter((i) => i.split('/').includes('serveur')).map((i) => `${court(racine, f)} → ${i}`));
}

/** Partie téléphone du compte : elle se suffit à elle-même. */
const COMPTE = ['src/community/codeCommunaute.ts', 'src/community/compteTelephone.ts', 'src/community/compteTextes.ts', 'src/community/adresseServeur.ts', 'src/community/envoiHttp.ts', 'src/community/echanges.ts', 'src/community/salonsDemo.ts'];

export function ecartsCompte(racine: string): string[] {
  return COMPTE.filter((f) => existsSync(join(racine, f))).flatMap((f) =>
    imports(join(racine, f))
      .map((i) => (i.startsWith('.') ? court(racine, resolve(racine, dirname(f), i)) : i))
      .filter((c) => !COMPTE.includes(c) && !PARTAGES.includes(c) && !c.startsWith('@noble/hashes/'))
      .map((c) => `${f} → ${c}`));
}
