# DjamSanté Femme (application mobile)

Application de santé menstruelle et d'éducation au corps, pour les filles et les femmes du Cameroun.
Local-first : les données restent sur le téléphone, dans une base chiffrée (SQLCipher), ouverte seulement après le code.

## Tester sur ton iPad (ou un téléphone) avec Expo Go

Sur le PC :

1. Installer Node.js 22 ou plus récent (nodejs.org).
2. Récupérer ce dossier, puis dans un terminal :
   ```
   npm install
   npx expo start
   ```
3. Sur l'iPad, installer **Expo Go** depuis l'App Store, se connecter au **même Wi-Fi** que le PC,
   puis scanner le QR code affiché par le terminal avec l'appareil photo.

Si le réseau Wi-Fi bloque la connexion : `npx expo start --tunnel`.

> Dans Expo Go, la base n'est **pas chiffrée** (Expo Go n'inclut pas SQLCipher) : l'écran Profil l'indique.
> Ne saisis pas de vraies données de santé dans Expo Go. Le chiffrement est actif dans une version compilée
> (Android Studio, EAS Build).

## Android Studio (test complet, chiffrement compris)

```
npx expo prebuild --platform android
npx expo run:android
```

## Trois façons de lancer l'application

| Lancement | Communauté | Contenus d'exemple |
|---|---|---|
| `npx expo start` | Démonstration sur le téléphone, rien n'est envoyé | Oui, marqués « Exemple » |
| Avec `EXPO_PUBLIC_COMMUNAUTE_URL` (voir `serveur/README.md`) | Vrai serveur sur ton PC, comptes fictifs | Magazine seulement |
| Profil EAS `production` (`EXPO_PUBLIC_VERSION=publique`) | Absente | Absents |

La mise en ligne est décrite dans [docs/deploiement.md](docs/deploiement.md). Rien n'est publié aujourd'hui.

## Vérifications

```
npm test           # tests automatiques (sécurité, règles métier, données, traductions)
npm run typecheck  # vérification des types
```

## Organisation

| Dossier | Contenu |
|---|---|
| `src/app` | Écrans (Expo Router) |
| `src/domain` | Règles métier : cycles, prévision adaptative, phases, motifs, rappels, bilan, profils, signaux |
| `src/data` | Schéma et accès aux données (sera rebranché sur l'API DjamSanté) |
| `src/security` | Clé de données, code (Argon2id), phrase de récupération, verrouillage, effacement |
| `src/platform` | Adaptateurs Expo (SecureStore, SQLite, aléa) |
| `src/ui` | Thème (palette du cahier des charges) et composants |
| `src/i18n` | Textes français et anglais |
| `src/content` | Articles et réponses guidées : **brouillons à faire relire** par le comité médical |
| `tests` | Tests Node (`node --test`) |
| `serveur` | Serveur de la communauté, essais locaux seulement : voir `serveur/README.md` |

## À valider avant tout lancement

- Seuils des signaux (`src/domain/signals.ts`, `RULES_VERSION` provisoire) : comité médical.
- Articles et réponses guidées : relecture signée et datée.
- Seuil d'âge du consentement parental : juriste (écran non encore créé).
