# Serveur de la communauté (essais locaux)

Socle du lot 2A, étape 1. Il répond seulement « je suis prêt ». Il ne contient ni compte, ni publication, ni donnée de santé.

**Données fictives seulement.** Il refuse de démarrer dans un autre mode que `local`.

## Lancer sur le PC

Il faut Node.js 22.18 ou plus récent et [Docker Desktop](https://www.docker.com/products/docker-desktop/), ouvert.

```
cd serveur
npm install
npm run preparer
npm run base
npm run migrer
npm run demarrer
```

Ouvre ensuite http://127.0.0.1:4100/v1/etat : la page doit afficher `"etat":"pret"`.
Pour arrêter le serveur : `Ctrl + C`. Pour arrêter la base : `npm run base:arreter`.

## Essayer depuis l'iPad

1. Mets l'iPad et le PC sur le même Wi-Fi, chez toi (pas un Wi-Fi public).
2. Lance `npm run demarrer:wifi`.
3. Si Windows demande une autorisation pour Node.js, accepte **réseau privé** seulement.
4. Ouvre dans Safari une des adresses affichées par le terminal.

Cette liaison n'est pas chiffrée. Arrête le serveur après l'essai.

## Lancer les tests

`npm test` utilise une seconde base, vide et gardée en mémoire. `npm run base` la démarre aussi.
Sans Docker : `npm run test:sans-base`.

## En cas de problème

| Message | Solution |
|---|---|
| Base injoignable | Ouvre Docker Desktop, puis `npm run base` et `npm run migrer` |
| Mot de passe refusé par la base | `npm run base:effacer` (efface la base locale), puis `npm run base` |
| Port déjà utilisé | Ferme l'autre terminal, ou change `DJAM_PORT` dans `.env.local` |

## Règles du dossier

- Une migration appliquée ne se modifie jamais : on ajoute un fichier `sql/00N_….sql`.
- Le serveur n'importe rien de `src/`, sauf `moderation.ts` et `distress.ts`. Un test le vérifie.
- Le journal n'écrit ni adresse IP, ni texte, ni code, ni secret.
