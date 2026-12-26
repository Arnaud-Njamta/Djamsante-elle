-- Comptes communautaires FICTIFS : ni nom, ni adresse, ni âge, ni donnée de santé.
-- Aucun secret n'est enregistré : seulement des empreintes SHA-256 de valeurs tirées au hasard.

CREATE TABLE communaute.compte (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Verrou du lot 2A. Le lever demandera une migration, donc une décision visible.
  fictif boolean NOT NULL DEFAULT true CONSTRAINT comptes_fictifs_seulement CHECK (fictif),
  cree_le date NOT NULL DEFAULT current_date
);

CREATE TABLE communaute.invitation (
  empreinte bytea PRIMARY KEY CHECK (length(empreinte) = 32),
  creee_le date NOT NULL DEFAULT current_date,
  utilisee_par uuid UNIQUE REFERENCES communaute.compte ON DELETE SET NULL,
  utilisee boolean NOT NULL DEFAULT false
);

CREATE TABLE communaute.session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  empreinte bytea NOT NULL UNIQUE CHECK (length(empreinte) = 32),
  origine text NOT NULL CHECK (origine IN ('creation', 'recuperation', 'appairage')),
  appareil text NOT NULL CHECK (appareil IN ('telephone', 'tablette')),
  creee_le date NOT NULL DEFAULT current_date,
  vue_le date NOT NULL DEFAULT current_date
);
CREATE INDEX ON communaute.session (compte_id);

-- Au plus un code actif et un code proposé par compte.
CREATE TABLE communaute.code_recuperation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  etat text NOT NULL DEFAULT 'propose' CHECK (etat IN ('propose', 'actif')),
  identifiant bytea NOT NULL UNIQUE CHECK (length(identifiant) = 16),
  verificateur bytea NOT NULL CHECK (length(verificateur) = 32),
  consequences text, -- version du texte accepté
  confirme_le timestamptz,
  utilise_le timestamptz,
  UNIQUE (compte_id, etat),
  CHECK (etat = 'propose' OR (consequences IS NOT NULL AND confirme_le IS NOT NULL))
);

CREATE TABLE communaute.appairage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compte_id uuid NOT NULL UNIQUE REFERENCES communaute.compte ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES communaute.session ON DELETE CASCADE,
  empreinte_code bytea NOT NULL UNIQUE CHECK (length(empreinte_code) = 32),
  demande_empreinte bytea CHECK (length(demande_empreinte) = 32),
  demande_appareil text CHECK (demande_appareil IN ('telephone', 'tablette')),
  expire_le timestamptz NOT NULL DEFAULT now() + interval '10 minutes'
);

-- Historique montré à la personne. Le serveur peut ajouter une ligne, jamais en changer ni en effacer une.
CREATE TABLE communaute.evenement (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  compte_id uuid NOT NULL REFERENCES communaute.compte ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('compte_cree', 'code_confirme', 'code_renouvele', 'compte_recupere', 'telephone_ajoute', 'telephone_ferme', 'autres_telephones_fermes')),
  le date NOT NULL DEFAULT current_date
);
CREATE INDEX ON communaute.evenement (compte_id, id);

-- Droits au plus juste. Aucune empreinte ne peut être modifiée, aucune invitation créée par le serveur.
GRANT SELECT, INSERT ON communaute.compte, communaute.evenement TO djam_serveur;
GRANT SELECT, UPDATE (utilisee_par, utilisee) ON communaute.invitation TO djam_serveur;
GRANT SELECT, INSERT, DELETE, UPDATE (vue_le) ON communaute.session TO djam_serveur;
GRANT SELECT, INSERT, DELETE, UPDATE (etat, consequences, confirme_le, utilise_le) ON communaute.code_recuperation TO djam_serveur;
GRANT SELECT, INSERT, DELETE, UPDATE (demande_empreinte, demande_appareil) ON communaute.appairage TO djam_serveur;
