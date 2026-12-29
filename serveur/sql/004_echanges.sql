-- Échanges entre adultes : publications, réponses, salons de groupe, réactions, signalements et modération.
-- Comptes toujours FICTIFS (verrou de 002). Aucune donnée de santé, aucune image, aucun message privé.
-- L'espace 13-17 ans reste fermé : la base elle-même refuse tout autre espace que « adulte ».

-- Équipe -------------------------------------------------------------------------------------------
ALTER TABLE communaute.invitation ADD COLUMN role_fictif text CHECK (role_fictif IN ('moderatrice', 'responsable'));
ALTER TABLE communaute.invitation ADD CONSTRAINT membre_ou_equipe CHECK (role_fictif IS NULL OR acces_fictif IS NULL);

CREATE TABLE communaute.equipe (
  compte_id uuid PRIMARY KEY REFERENCES communaute.compte ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('moderatrice', 'responsable')),
  vue_le timestamptz NOT NULL DEFAULT now() -- dernière activité : elle dit si la modération est vraiment là
);
-- Le rôle vient seulement d'une invitation créée sur l'ordinateur de l'équipe. Le serveur ne peut pas l'inventer.
CREATE FUNCTION communaute.donner_role() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
  AS $$
    BEGIN
      IF NEW.role_fictif IS NOT NULL AND NEW.utilisee_par IS NOT NULL AND NOT OLD.utilisee THEN
        INSERT INTO communaute.equipe (compte_id, role) VALUES (NEW.utilisee_par, NEW.role_fictif);
      END IF;
      RETURN NEW;
    END
  $$;
REVOKE ALL ON FUNCTION communaute.donner_role() FROM PUBLIC;
CREATE TRIGGER donner_role AFTER UPDATE ON communaute.invitation FOR EACH ROW EXECUTE FUNCTION communaute.donner_role();

-- Présence prévue de la modération. Un salon n'accepte de messages que si une modératrice est prévue ET active.
CREATE TABLE communaute.permanence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compte_id uuid NOT NULL REFERENCES communaute.equipe ON DELETE CASCADE,
  debut timestamptz NOT NULL,
  fin timestamptz NOT NULL,
  CHECK (fin > debut AND fin <= debut + interval '8 hours')
);
CREATE INDEX ON communaute.permanence (fin);

-- Profils ------------------------------------------------------------------------------------------
-- Deux personnes ne peuvent plus porter le même pseudonyme (majuscules, accents et espaces ne comptent pas).
ALTER TABLE communaute.profil ADD COLUMN pseudonyme_cle text UNIQUE;
CREATE TABLE communaute.charte (
  compte_id uuid PRIMARY KEY REFERENCES communaute.compte ON DELETE CASCADE,
  version text NOT NULL,
  acceptee_le date NOT NULL DEFAULT current_date
);

-- Salons -------------------------------------------------------------------------------------------
CREATE TABLE communaute.salon (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  categorie_id text NOT NULL REFERENCES communaute.categorie,
  espace text NOT NULL DEFAULT 'adulte' CONSTRAINT salon_ado_ferme CHECK (espace = 'adulte'),
  titre_fr text NOT NULL CHECK (length(titre_fr) BETWEEN 3 AND 60),
  titre_en text NOT NULL CHECK (length(titre_en) BETWEEN 3 AND 60),
  description_fr text NOT NULL CHECK (length(description_fr) BETWEEN 3 AND 280),
  description_en text NOT NULL CHECK (length(description_en) BETWEEN 3 AND 280),
  -- Ce qu'on voit sans être membre, et si l'on peut entrer : deux réglages indépendants.
  visibilite text NOT NULL DEFAULT 'description' CHECK (visibilite IN ('apercu', 'description', 'cache')),
  entree text NOT NULL DEFAULT 'libre' CHECK (entree IN ('libre', 'fermee')),
  ouvert boolean NOT NULL DEFAULT true, -- fermeture exceptionnelle
  cree_le timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE communaute.salon_membre (
  salon_id uuid NOT NULL REFERENCES communaute.salon ON DELETE CASCADE,
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  depuis date NOT NULL DEFAULT current_date,
  PRIMARY KEY (salon_id, compte_id)
);

-- Contributions : publications, réponses et messages de salon ------------------------------------------
CREATE TABLE communaute.contribution (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ordre bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  genre text NOT NULL CHECK (genre IN ('publication', 'reponse', 'message')),
  espace text NOT NULL DEFAULT 'adulte' CONSTRAINT contribution_ado_fermee CHECK (espace = 'adulte'),
  -- Vide seulement après suppression par l'autrice.
  auteur uuid REFERENCES communaute.compte,
  categorie_id text REFERENCES communaute.categorie,
  sous_theme_id text REFERENCES communaute.sous_theme ON DELETE SET NULL,
  nature text CHECK (nature IN ('temoignage', 'question', 'astuce')),
  salon_id uuid REFERENCES communaute.salon ON DELETE CASCADE,
  fil uuid REFERENCES communaute.contribution ON DELETE CASCADE,
  repond_a uuid REFERENCES communaute.contribution ON DELETE SET NULL,
  version_vue int, -- version de la publication affichée quand la réponse a été écrite
  anonyme boolean NOT NULL DEFAULT false,
  etat text NOT NULL CHECK (etat IN ('visible', 'en_attente', 'retiree', 'supprimee')),
  attention text CHECK (attention IN ('detresse', 'signalements', 'reprise')),
  version int NOT NULL DEFAULT 1,
  creee_le timestamptz NOT NULL DEFAULT now(),
  CHECK ((etat = 'supprimee') = (auteur IS NULL)),
  CHECK (genre <> 'publication' OR (categorie_id IS NOT NULL AND nature IS NOT NULL AND salon_id IS NULL AND fil IS NULL)),
  CHECK (genre <> 'reponse' OR (fil IS NOT NULL AND salon_id IS NULL AND categorie_id IS NULL)),
  CHECK (genre <> 'message' OR (salon_id IS NOT NULL AND fil IS NULL AND categorie_id IS NULL AND NOT anonyme))
);
CREATE INDEX ON communaute.contribution (ordre DESC) WHERE genre = 'publication';
CREATE INDEX ON communaute.contribution (salon_id, ordre DESC) WHERE genre = 'message';
CREATE INDEX ON communaute.contribution (fil, ordre);
CREATE INDEX ON communaute.contribution (repond_a);
CREATE INDEX ON communaute.contribution (auteur, creee_le);
CREATE INDEX ON communaute.contribution (attention) WHERE attention IS NOT NULL;

-- Chaque modification ajoute une version. Le serveur ne peut ni en changer une, ni en effacer une.
CREATE TABLE communaute.version (
  contribution_id uuid NOT NULL REFERENCES communaute.contribution ON DELETE CASCADE,
  numero int NOT NULL,
  titre text CHECK (length(titre) BETWEEN 1 AND 120),
  texte text NOT NULL CHECK (length(texte) BETWEEN 1 AND 1000),
  empreinte bytea NOT NULL CHECK (length(empreinte) = 32),
  le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contribution_id, numero)
);

CREATE TABLE communaute.reaction (
  contribution_id uuid NOT NULL REFERENCES communaute.contribution ON DELETE CASCADE,
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('soutien', 'merci', 'moi_aussi')),
  PRIMARY KEY (contribution_id, compte_id, type)
);

-- Protection entre membres --------------------------------------------------------------------------
CREATE TABLE communaute.signalement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contribution_id uuid NOT NULL REFERENCES communaute.contribution ON DELETE CASCADE,
  version int NOT NULL,
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  motif text NOT NULL CHECK (motif IN ('danger', 'harcelement', 'donnees_perso', 'faux_conseil', 'vente', 'inapproprie', 'autre')),
  le timestamptz NOT NULL DEFAULT now(),
  issue text CHECK (issue IN ('retiree', 'laissee')), -- vide : pas encore examiné
  UNIQUE (contribution_id, version, compte_id)
);
CREATE INDEX ON communaute.signalement (compte_id);

-- « anonyme » : bloquer une personne vue sous « Anonyme » ne cache pas ce qu'elle publie sous son pseudonyme,
-- sinon le blocage révélerait qui elle est.
CREATE TABLE communaute.blocage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  cible uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  anonyme boolean NOT NULL,
  nom text, -- nom affiché ce jour-là ; vide pour « Anonyme »
  le date NOT NULL DEFAULT current_date,
  UNIQUE (compte_id, cible, anonyme),
  CHECK (compte_id <> cible)
);

-- Décisions de l'équipe, avec un seul recours, jugé par une autre personne -------------------------------
CREATE TABLE communaute.decision (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contribution_id uuid NOT NULL REFERENCES communaute.contribution ON DELETE CASCADE,
  version int NOT NULL,
  par uuid REFERENCES communaute.compte ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN ('laisser', 'retirer')),
  motif text CHECK (motif IN ('danger', 'harcelement', 'donnees_perso', 'faux_conseil', 'vente', 'inapproprie', 'autre')),
  le timestamptz NOT NULL DEFAULT now(),
  recours_texte text CHECK (length(recours_texte) BETWEEN 1 AND 500),
  recours_le timestamptz,
  recours_par uuid REFERENCES communaute.compte ON DELETE SET NULL,
  recours_issue text CHECK (recours_issue IN ('maintenir', 'retablir')),
  CHECK (action = 'laisser' OR motif IS NOT NULL),
  CONSTRAINT recours_independant CHECK (recours_par IS NULL OR par IS NULL OR recours_par <> par)
);
CREATE INDEX ON communaute.decision (contribution_id, le DESC);

CREATE TABLE communaute.suspension (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  par uuid REFERENCES communaute.compte ON DELETE SET NULL,
  motif text NOT NULL CHECK (motif IN ('danger', 'harcelement', 'donnees_perso', 'faux_conseil', 'vente', 'inapproprie', 'autre')),
  debut timestamptz NOT NULL DEFAULT now(),
  fin timestamptz NOT NULL,
  levee_le timestamptz,
  CHECK (fin > debut AND fin <= debut + interval '30 days')
);
CREATE INDEX ON communaute.suspension (compte_id, fin);

-- Suppression ----------------------------------------------------------------------------------------
-- Une sauvegarde restaurée fait revenir des textes supprimés, corrigés ou retirés depuis. Cette liste, copiée à part
-- (npm run journal), permet de les faire disparaître de nouveau (npm run rejouer). Aucun texte, aucun nom.
CREATE TABLE communaute.journal_suppression (
  objet text NOT NULL CHECK (objet IN ('compte', 'contribution', 'modification', 'retrait')),
  id uuid NOT NULL,
  version int CHECK ((version IS NOT NULL) = (objet IN ('modification', 'retrait'))),
  le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (objet, id)
);
CREATE FUNCTION communaute.noter_retrait() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
  AS $$
    BEGIN
      IF NEW.version > OLD.version THEN
        INSERT INTO communaute.journal_suppression (objet, id, version) VALUES ('modification', NEW.id, NEW.version)
          ON CONFLICT (objet, id) DO UPDATE SET version = EXCLUDED.version, le = now();
      END IF;
      IF NEW.etat = 'retiree' AND OLD.etat <> 'retiree' THEN
        INSERT INTO communaute.journal_suppression (objet, id, version) VALUES ('retrait', NEW.id, NEW.version)
          ON CONFLICT (objet, id) DO UPDATE SET version = EXCLUDED.version, le = now();
      ELSIF OLD.etat = 'retiree' AND NEW.etat <> 'retiree' THEN
        DELETE FROM communaute.journal_suppression WHERE objet = 'retrait' AND id = NEW.id;
      END IF;
      RETURN NULL;
    END
  $$;
REVOKE ALL ON FUNCTION communaute.noter_retrait() FROM PUBLIC;
CREATE TRIGGER noter_retrait AFTER UPDATE OF version, etat ON communaute.contribution FOR EACH ROW EXECUTE FUNCTION communaute.noter_retrait();

-- Vide des contributions. Les réponses des autres restent.
-- Une place vide subsiste seulement si d'autres ont répondu ; elle ne contient ni texte, ni autrice.
-- Jamais accessible au serveur : il passe par effacer_contributions, limitée à la personne connectée.
CREATE FUNCTION communaute.vider_contributions(cibles uuid[]) RETURNS int
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
    DECLARE
      ids uuid[];
    BEGIN
      WITH fait AS (
        UPDATE communaute.contribution SET etat = 'supprimee', auteur = NULL, attention = NULL, anonyme = false
         WHERE id = ANY(cibles) AND etat <> 'supprimee' RETURNING id)
      SELECT coalesce(array_agg(id), '{}') INTO ids FROM fait;
      DELETE FROM communaute.version WHERE contribution_id = ANY(ids);
      DELETE FROM communaute.reaction WHERE contribution_id = ANY(ids);
      DELETE FROM communaute.signalement WHERE contribution_id = ANY(ids);
      DELETE FROM communaute.decision WHERE contribution_id = ANY(ids);
      DELETE FROM communaute.journal_suppression WHERE objet IN ('modification', 'retrait') AND id = ANY(ids);
      INSERT INTO communaute.journal_suppression (objet, id) SELECT 'contribution', unnest(ids) ON CONFLICT DO NOTHING;
      DELETE FROM communaute.contribution WHERE etat = 'supprimee' AND genre = 'message';
      DELETE FROM communaute.contribution WHERE etat = 'supprimee' AND genre = 'reponse' AND repond_a IS NOT NULL;
      DELETE FROM communaute.contribution c WHERE etat = 'supprimee' AND genre = 'reponse'
        AND NOT EXISTS (SELECT 1 FROM communaute.contribution x WHERE x.repond_a = c.id);
      DELETE FROM communaute.contribution c WHERE etat = 'supprimee' AND genre = 'publication'
        AND NOT EXISTS (SELECT 1 FROM communaute.contribution x WHERE x.fil = c.id);
      RETURN cardinality(ids);
    END
  $$;
REVOKE ALL ON FUNCTION communaute.vider_contributions(uuid[]) FROM PUBLIC;

-- Efface une contribution de la personne connectée, ou toutes.
CREATE FUNCTION communaute.effacer_contributions(connexion bytea, cible uuid DEFAULT NULL) RETURNS int
  LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
  AS $$
    SELECT communaute.vider_contributions(ARRAY(
      SELECT c.id FROM communaute.contribution c JOIN communaute.session s ON s.compte_id = c.auteur
       WHERE s.empreinte = connexion AND (cible IS NULL OR c.id = cible)))
  $$;
REVOKE ALL ON FUNCTION communaute.effacer_contributions(bytea, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION communaute.effacer_contributions(bytea, uuid) TO djam_serveur;

-- Même règle qu'en 003 (présenter une connexion ouverte), en effaçant d'abord les contributions.
CREATE OR REPLACE FUNCTION communaute.supprimer_compte(connexion bytea) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
  AS $$
    DECLARE
      moi uuid;
    BEGIN
      SELECT compte_id INTO moi FROM communaute.session WHERE empreinte = connexion;
      IF moi IS NULL THEN RETURN false; END IF;
      PERFORM communaute.effacer_contributions(connexion);
      INSERT INTO communaute.journal_suppression (objet, id) VALUES ('compte', moi) ON CONFLICT DO NOTHING;
      DELETE FROM communaute.compte WHERE id = moi;
      RETURN true;
    END
  $$;

-- Droits au plus juste ---------------------------------------------------------------------------------
GRANT SELECT, UPDATE (vue_le) ON communaute.equipe TO djam_serveur;
GRANT SELECT, INSERT, DELETE ON communaute.permanence, communaute.salon_membre, communaute.reaction, communaute.blocage TO djam_serveur;
GRANT SELECT, INSERT ON communaute.charte, communaute.version TO djam_serveur;
GRANT UPDATE (version, acceptee_le) ON communaute.charte TO djam_serveur;
GRANT SELECT, INSERT, UPDATE (categorie_id, titre_fr, titre_en, description_fr, description_en, visibilite, entree, ouvert) ON communaute.salon TO djam_serveur;
GRANT SELECT, INSERT, UPDATE (etat, attention, version) ON communaute.contribution TO djam_serveur;
GRANT SELECT, INSERT, UPDATE (issue) ON communaute.signalement TO djam_serveur;
GRANT SELECT, INSERT, UPDATE (recours_texte, recours_le, recours_par, recours_issue) ON communaute.decision TO djam_serveur;
GRANT SELECT, INSERT, UPDATE (levee_le) ON communaute.suspension TO djam_serveur;
