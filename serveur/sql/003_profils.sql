-- Profil, accès, catégories et favoris des comptes fictifs. Aucune publication, aucune donnée de santé.

ALTER TABLE communaute.compte ADD COLUMN statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'suspendu'));

-- Aucune méthode réelle n'est choisie : « fictive » sert aux essais, et la base refuse toute autre valeur.
ALTER TABLE communaute.invitation ADD COLUMN acces_fictif text CHECK (acces_fictif IN ('adulte', 'ado'));
CREATE TABLE communaute.attestation_age (
  compte_id uuid PRIMARY KEY REFERENCES communaute.compte ON DELETE CASCADE,
  espace text NOT NULL CHECK (espace IN ('adulte', 'ado')),
  methode text NOT NULL CONSTRAINT methode_non_decidee CHECK (methode = 'fictive'),
  expire_le timestamptz NOT NULL DEFAULT now() + interval '30 days' -- valeur d'essai, pas une règle
);

CREATE TABLE communaute.profil (
  compte_id uuid PRIMARY KEY REFERENCES communaute.compte ON DELETE CASCADE,
  public boolean NOT NULL,
  pseudonyme text NOT NULL CHECK (length(pseudonyme) BETWEEN 2 AND 24),
  nom_affiche text CHECK (length(nom_affiche) BETWEEN 1 AND 40),
  avatar text NOT NULL,
  couleur text NOT NULL,
  bio text CHECK (length(bio) BETWEEN 1 AND 140)
);

CREATE TABLE communaute.categorie (
  id text PRIMARY KEY CHECK (id ~ '^[a-z_]{2,40}$'),
  ordre int NOT NULL UNIQUE,
  emoji text NOT NULL,
  couleur text NOT NULL,
  pro boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  titre_fr text NOT NULL,
  titre_en text NOT NULL,
  description_fr text NOT NULL,
  description_en text NOT NULL
);
CREATE TABLE communaute.categorie_espace (
  categorie_id text NOT NULL REFERENCES communaute.categorie ON DELETE CASCADE,
  espace text NOT NULL CHECK (espace IN ('adulte', 'ado')),
  PRIMARY KEY (categorie_id, espace)
);
CREATE TABLE communaute.sous_theme (
  id text PRIMARY KEY CHECK (id ~ '^[a-z_]{2,40}$'),
  categorie_id text NOT NULL REFERENCES communaute.categorie ON DELETE CASCADE,
  titre_fr text NOT NULL,
  titre_en text NOT NULL,
  ordre int NOT NULL
);
CREATE TABLE communaute.favori (
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  categorie_id text NOT NULL REFERENCES communaute.categorie ON DELETE CASCADE,
  PRIMARY KEY (compte_id, categorie_id)
);

-- Catégories de départ : les neuf cercles de l'application. Aucun exemple de contenu n'est copié.
INSERT INTO communaute.categorie (id, ordre, emoji, couleur, pro, titre_fr, titre_en, description_fr, description_en) VALUES
  ('premieres_regles', 1, '🌸', '#B83A62', false, 'Premières règles', 'First period', 'Se préparer, poser ses questions, partager ce qu’on a vécu.', 'Get ready, ask questions, share what you went through.'),
  ('corps_change', 2, '🌱', '#08796F', false, 'Mon corps change', 'My body is changing', 'Puberté, poitrine, poils, émotions : tout ce qui bouge.', 'Puberty, breasts, hair, emotions: everything that moves.'),
  ('comprendre_cycle', 3, '🌙', '#5034A3', false, 'Comprendre son cycle', 'Understanding your cycle', 'Rythme, retards, phases : apprendre à se connaître.', 'Rhythm, delays, phases: getting to know yourself.'),
  ('douleurs', 4, '🫶🏾', '#A03142', false, 'Douleurs menstruelles', 'Period pain', 'Ce qui soulage, et quand il faut consulter.', 'What helps, and when to see someone.'),
  ('bien_etre', 5, '🌿', '#08796F', false, 'Bien-être', 'Well-being', 'Repos, sport, alimentation, moral : prendre soin de soi.', 'Rest, sport, food, mood: taking care of yourself.'),
  ('confiance', 6, '✨', '#7055C6', false, 'Confiance en soi', 'Self-confidence', 'Briser la honte, s’affirmer, s’entraider.', 'Breaking shame, speaking up, helping each other.'),
  ('hygiene', 7, '💧', '#135A56', false, 'Hygiène intime', 'Intimate hygiene', 'Protections, gestes simples, idées reçues.', 'Products, simple habits, myths.'),
  ('contraception', 8, '🗓️', '#785220', false, 'Contraception', 'Contraception', 'Expériences et questions, sans jugement.', 'Experiences and questions, without judgement.'),
  ('question_pro', 9, '🩺', '#08796F', true, 'Questions à une pro', 'Ask a professional', 'Un cercle prévu pour échanger avec des professionnelles de santé.', 'A circle planned for talking with health professionals.');
INSERT INTO communaute.categorie_espace (categorie_id, espace)
  SELECT id, 'ado' FROM communaute.categorie WHERE id <> 'contraception'
  UNION ALL SELECT id, 'adulte' FROM communaute.categorie WHERE id NOT IN ('premieres_regles', 'corps_change');

-- Seule façon de supprimer un compte depuis le serveur : présenter une connexion ouverte de ce compte.
-- Le serveur ne reçoit donc aucun droit général de suppression.
CREATE FUNCTION communaute.supprimer_compte(connexion bytea) RETURNS boolean
  LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
  AS $$
    WITH fait AS (DELETE FROM communaute.compte WHERE id = (SELECT compte_id FROM communaute.session WHERE empreinte = connexion) RETURNING 1)
    SELECT EXISTS (SELECT 1 FROM fait)
  $$;
REVOKE ALL ON FUNCTION communaute.supprimer_compte(bytea) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION communaute.supprimer_compte(bytea) TO djam_serveur;

GRANT SELECT, INSERT ON communaute.attestation_age TO djam_serveur;
GRANT SELECT, INSERT, UPDATE, DELETE ON communaute.profil TO djam_serveur;
GRANT SELECT ON communaute.categorie, communaute.categorie_espace, communaute.sous_theme TO djam_serveur;
GRANT SELECT, INSERT, DELETE ON communaute.favori TO djam_serveur;
