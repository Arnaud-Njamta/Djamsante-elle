# Serveur de la communauté (essais locaux)

Comptes **fictifs**, profils, fil, salons de groupe et modération. Aucune donnée de santé.
Le fonctionnement exact est dans [COMPTES.md](COMPTES.md) (comptes) et [ECHANGES.md](ECHANGES.md) (textes, salons, équipe).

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

## Voir le parcours des comptes

Installe une fois les paquets de l'application (`npm install` à la racine). Laisse le serveur ouvert, puis dans un autre terminal :

```
cd serveur
npm run essayer
```

Trois téléphones fictifs créent un compte, ajoutent un appareil, perdent tout, récupèrent le compte, puis le suppriment.
`npm run inviter -- adulte` crée une invitation d'essai. Sans `adulte` ni `ado`, le compte n'aura aucun accès.
`npm run inviter -- moderatrice` et `npm run inviter -- responsable` créent les comptes de l'équipe.

## Essayer depuis l'iPad

1. Mets l'iPad et le PC sur le même Wi-Fi, chez toi (pas un Wi-Fi public).
2. Lance `npm run demarrer:wifi`.
3. Si Windows demande une autorisation pour Node.js, accepte **réseau privé** seulement.
4. Ouvre dans Safari une des adresses affichées par le terminal. La page doit afficher `"etat":"pret"`.
5. À la racine du projet (pas dans `serveur`), crée un fichier `.env.local` avec cette adresse, sans `/v1/etat` :

   ```
   EXPO_PUBLIC_COMMUNAUTE_URL=http://192.168.1.20:4100
   ```

6. Dans un autre terminal, à la racine : `npx expo start -c`, puis ouvre l'application dans Expo Go.
7. Dans `serveur`, lance `npm run inviter -- adulte`. Dans l'application : Communauté, « Créer un compte ».

Pour essayer un salon : ouvre l'application avec un compte `responsable`, crée un salon, puis « Présence », « Je suis là pour 2 h ». Un second appareil avec un compte `adulte` peut alors y écrire.

Pour retrouver la démonstration, supprime cette ligne et relance `npx expo start -c`.
L'application refuse toute adresse d'Internet, et une version publiée ignore ce réglage.

Cette liaison n'est pas chiffrée. Arrête le serveur après l'essai.

## Lancer les tests

`npm test` utilise une seconde base, vide et gardée en mémoire. `npm run base` la démarre aussi.
Sans Docker : `npm run test:sans-base`.

## En cas de problème

| Message | Solution |
|---|---|
| Lance d'abord « npm run migrer » | `npm run migrer`, après chaque mise à jour |
| Base injoignable | Ouvre Docker Desktop, puis `npm run base` et `npm run migrer` |
| Mot de passe refusé par la base | `npm run base:effacer` (efface la base locale), puis `npm run base` |
| L'application dit que le serveur ne répond pas | Vérifie l'étape 4 dans Safari. L'adresse du PC peut changer : relis celle du terminal |
| Port déjà utilisé | Ferme l'autre terminal, ou change `DJAM_PORT` dans `.env.local` |

## Règles du dossier

- Une migration appliquée ne se modifie jamais : on ajoute un fichier `sql/00N_….sql`.
- Le serveur n'importe rien de `src/`, sauf `moderation.ts` et `distress.ts`. Un test le vérifie.
- Le journal n'écrit ni adresse IP, ni texte, ni code, ni secret.
