// Schéma local (section 9). Toutes les tables portent id (UUID), cree_le et modifie_le (UTC),
// pour la future synchronisation avec DjamSanté. Les jours sont des dates civiles AAAA-MM-JJ.
import type { SqlDb } from './sql.ts';

const MIGRATIONS: string[] = [
  `
  CREATE TABLE profil (
    id TEXT PRIMARY KEY,
    pseudo TEXT,
    annee_naissance INTEGER,
    premieres_regles TEXT CHECK (premieres_regles IN ('oui','pas_encore','ne_sait_pas')),
    type_profil TEXT NOT NULL CHECK (type_profil IN ('avant_regles','adolescente','adulte','neutre')),
    regularite TEXT,
    douleurs TEXT,
    sujet_interet TEXT,
    langue TEXT NOT NULL DEFAULT 'fr',
    theme TEXT NOT NULL DEFAULT 'systeme',
    mode_discret INTEGER NOT NULL DEFAULT 0,
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  CREATE TABLE periode_regles (
    id TEXT PRIMARY KEY,
    date_debut TEXT NOT NULL,
    date_fin TEXT,
    en_cours INTEGER NOT NULL DEFAULT 0,
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  CREATE INDEX periode_regles_debut ON periode_regles(date_debut);
  CREATE TABLE jour_flux (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL UNIQUE,
    flux TEXT NOT NULL CHECK (flux IN ('leger','moyen','abondant','tres_abondant')),
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  CREATE TABLE ressenti (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL UNIQUE,
    douleur INTEGER CHECK (douleur BETWEEN 0 AND 10),
    localisations TEXT NOT NULL DEFAULT '[]',
    humeur TEXT,
    energie TEXT,
    sommeil TEXT,
    symptomes TEXT NOT NULL DEFAULT '[]',
    effet_activites TEXT CHECK (effet_activites IN ('aucun','ralenti','arret','absence')),
    note TEXT CHECK (note IS NULL OR length(note) <= 300),
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  CREATE TABLE consentement (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('ia','ia_suivi','sauvegarde','parental','statistiques')),
    accorde INTEGER NOT NULL,
    date TEXT NOT NULL,
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  CREATE TABLE signal (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    niveau INTEGER NOT NULL,
    version_regles TEXT NOT NULL,
    date_detection TEXT NOT NULL,
    vu_le TEXT,
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL,
    UNIQUE (type, date_detection)
  );
  CREATE TABLE message_assistant (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('utilisatrice','assistant')),
    texte TEXT NOT NULL,
    date TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('guide','ia')),
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  `,
  // Version 2 : questionnaire adaptatif (M15) et journal intime (M11).
  `
  ALTER TABLE profil ADD COLUMN duree_cycle_habituelle INTEGER CHECK (duree_cycle_habituelle BETWEEN 15 AND 90);
  ALTER TABLE profil ADD COLUMN duree_regles_habituelle INTEGER CHECK (duree_regles_habituelle BETWEEN 1 AND 15);
  ALTER TABLE profil ADD COLUMN contraception TEXT;
  ALTER TABLE profil ADD COLUMN diagnostics TEXT;
  CREATE TABLE journal (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    texte TEXT NOT NULL CHECK (length(texte) <= 2000),
    humeur TEXT,
    etiquettes TEXT,
    question TEXT,
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  CREATE INDEX journal_date ON journal (date);
  `,
  // Version 3 : communauté et magazine (M12, M13). Brouillons et enregistrements restent chiffrés
  // sur le téléphone : ce qu'on lit ou garde de côté peut en dire long sur sa santé.
  `
  CREATE TABLE brouillon (
    id TEXT PRIMARY KEY,
    nature TEXT NOT NULL,
    cercle TEXT NOT NULL,
    titre TEXT,
    texte TEXT NOT NULL CHECK (length(texte) <= 8000),
    anonyme INTEGER NOT NULL DEFAULT 1,
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  CREATE TABLE enregistrement (
    id TEXT PRIMARY KEY,
    cible TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('publication','magazine','masque')),
    cree_le TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  `,
  // Version 4 (lot 1), ajouts seulement : saisies en cours (C2) et choix de masquer l'estimation (C6).
  // Ne jamais retirer cette étape, même en annulant une correction : les bases déjà migrées la comptent.
  `
  CREATE TABLE saisie_en_cours (
    cle TEXT PRIMARY KEY,
    contenu TEXT NOT NULL,
    modifie_le TEXT NOT NULL
  );
  ALTER TABLE profil ADD COLUMN masquer_estimation INTEGER NOT NULL DEFAULT 0;
  `,
  // Version 5 (lot 3), ajouts seulement : situation (grossesse, périménopause…), choix d'afficher la période
  // fertile, et rappels. Les rappels restent dans la base chiffrée ; le système n'en connaît que l'heure.
  `
  ALTER TABLE profil ADD COLUMN situation TEXT CHECK (situation IN ('aucune','grossesse','apres_naissance','perimenopause'));
  ALTER TABLE profil ADD COLUMN periode_fertile INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE rappel (
    type TEXT PRIMARY KEY CHECK (type IN ('regles','ressenti','comprime')),
    actif INTEGER NOT NULL DEFAULT 0,
    heure TEXT NOT NULL,
    avance INTEGER NOT NULL DEFAULT 2 CHECK (avance BETWEEN 0 AND 7),
    modifie_le TEXT NOT NULL
  );
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export async function migrate(db: SqlDb): Promise<number> {
  const [{ user_version }] = await db.all<{ user_version: number }>('PRAGMA user_version;');
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    await db.transaction(async () => {
      await db.exec(MIGRATIONS[v]);
      await db.exec(`PRAGMA user_version = ${v + 1};`);
    });
  }
  return MIGRATIONS.length;
}
