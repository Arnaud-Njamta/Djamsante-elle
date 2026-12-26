-- Accès de départ. Aucune donnée : les tables des comptes arrivent à l'étape 2.
-- Tout est retiré à tout le monde, puis le serveur reçoit seulement le droit de se connecter.
DO $$
BEGIN
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO djam_serveur', current_database());
END
$$;

REVOKE ALL ON SCHEMA public FROM PUBLIC;

CREATE SCHEMA communaute;
GRANT USAGE ON SCHEMA communaute TO djam_serveur;
