# Mise en ligne : ce qui est prêt, ce qui manque

Rien n'est publié ni hébergé. Ce document sert le jour où l'équipe le décide.

## 1. L'application de suivi

Elle peut sortir seule, sans communauté : tout reste sur le téléphone.

**Prêt**

- Profil EAS `production` : pas de communauté, pas d'article d'exemple, pas d'outil d'équipe (`tests/version.test.ts`).
- Base chiffrée (SQLCipher), sauvegarde Android désactivée, captures d'écran bloquées.
- Écran « Confidentialité », lisible avant de créer un code.
- L'export Android se construit.

**À faire par l'équipe, dans cet ordre**

1. Essayer une version compilée sur un vrai iPad ou iPhone et un vrai Android : chiffrement, rappels, bilan PDF, partage. Expo Go ne chiffre pas.
2. Faire relire les articles, les réponses guidées, les seuils d'alerte et les phrases sur l'ovulation par des professionnelles de santé.
   Appeler aussi chaque numéro de `src/content/numeros.ts` et faire relire la page « En sécurité » par une association spécialisée.
3. Faire relire `docs/confidentialite.md` par un juriste, puis publier ce texte à une adresse web : les magasins l'exigent.
4. Choisir l'identifiant définitif. Il vaut `cm.djamsante.femme.preuve` dans `app.json` et **ne peut plus changer après la première publication**.
5. Répondre à la question d'Apple sur le chiffrement (`ITSAppUsesNonExemptEncryption`). L'application chiffre une base : la réponse engage l'éditeur.
6. Ouvrir les comptes Apple Developer et Google Play, puis `eas build --profile production`.
7. Remplir les fiches : catégorie santé, âge, données collectées (aucune par cette version), captures d'écran.

## 2. La communauté

Le serveur refuse volontairement de tourner ailleurs que sur un ordinateur local. Trois verrous le garantissent : le mode `local`, l'adresse privée obligatoire et la marque « fictif » dans la base. Les retirer est une décision, pas un réglage.

**Avant de les retirer**

| Sujet | Pourquoi | Qui |
|---|---|---|
| Preuve d'âge | L'accès actuel est donné par invitation d'essai : il ne prouve rien | Équipe et juriste |
| Équipe de modération | Au moins 2 personnes, sinon aucun second avis n'est possible | Équipe |
| Protocole de détresse | L'application affiche des numéros mais ne prévient personne | Professionnelles |
| Durées de conservation | Un texte supprimé disparaît sans copie, même après un signalement | Juriste |
| Hébergeur et pays | Des favoris comme « Contraception » sont sensibles | Équipe et juriste |
| Audit extérieur | La revue actuelle a été faite par l'outil qui a écrit le code | Spécialiste indépendant |

**Travail technique restant**

- HTTPS devant le serveur, et lecture de la vraie adresse derrière ce relais (le débit limité en dépend).
- Un mode hébergé avec ses propres réglages et ses secrets hors du dépôt.
- Sauvegardes chiffrées, avec un essai de restauration.
- Compteurs de débit partagés s'il y a plusieurs serveurs.
- Alertes de panne, sans texte ni adresse dans les journaux.

**Restaurer une sauvegarde sans faire revenir ce qui a été supprimé**

1. Copier souvent le journal ailleurs que la base : `npm run journal -- journal.json`. Il ne contient que des identifiants.
2. Arrêter le serveur et restaurer la sauvegarde.
3. `npm run rejouer -- journal.json` : comptes et textes supprimés disparaissent de nouveau. Les textes corrigés ou retirés depuis sont cachés.

Ce qui a changé entre la dernière copie du journal et la panne n'est pas couvert.

## 3. Paquets extérieurs

`npm audit` ne signale rien pour le serveur. Pour l'application, il signale des paquets de fabrication (`node-forge`, `minimatch`) et `domutils`, embarqué par `react-native-svg` pour lire des dessins venus de l'extérieur, ce que l'application ne fait pas. À revoir à chaque mise à jour d'Expo.
