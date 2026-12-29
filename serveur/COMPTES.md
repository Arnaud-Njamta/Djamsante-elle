# Comptes communautaires : fonctionnement exact (lot 2A, étapes 2 à 5)

Comptes fictifs seulement. La base refuse tout compte qui ne porte pas la marque « fictif ».

## Les deux secrets

| | Secret de connexion | Code de récupération |
|---|---|---|
| Créé par | Le téléphone, au hasard | Le téléphone, au hasard |
| Taille | 256 bits | 120 bits, plus un caractère de contrôle |
| Forme | Invisible | `XXXXX-XXXXX-XXXXX-XXXXX-XXXXX`, sans I, L, O ni U |
| Gardé où | Coffre du téléphone | Sur papier, par l'utilisatrice ; jamais enregistré par l'application |
| Vu par le serveur | À chaque appel ; seule son empreinte est enregistrée | Jamais : le téléphone envoie des valeurs calculées |

À partir du code, le téléphone calcule un **identifiant** (retrouve le compte) et une **preuve** (ouvre le compte).
Le serveur enregistre l'identifiant et l'empreinte de la preuve. Il ne peut pas remonter au code.

## Création

1. Le téléphone tire le secret et le range dans son coffre **avant** l'envoi. Une coupure ne crée donc pas deux comptes.
2. Il envoie l'invitation et les empreintes. Une invitation sert une seule fois.
3. L'écran présente les conséquences de la perte du code. La personne les accepte explicitement.
4. Elle retape deux groupes tirés au hasard. Le code devient actif, et le compte aussi.

Tant que l'étape 4 n'est pas faite, le compte est `code_a_confirmer` : il ne peut que se consulter, confirmer ou refaire son code.

## Téléphone perdu, code noté

1. Le caractère de contrôle arrête les fautes de frappe avant tout envoi.
2. Le serveur vérifie la preuve, ouvre une connexion pour ce téléphone et ferme **toutes** les autres.
3. Un nouveau code est exigé. L'ancien marche encore jusqu'à la confirmation du nouveau, pour qu'une panne ne ferme pas le compte à jamais.

## Ancien téléphone disponible

1. L'ancien affiche un code court : 8 caractères, 10 minutes, un seul usage.
2. Le nouveau le tape. Les deux écrans affichent 6 chiffres.
3. L'ancien accepte seulement si les chiffres sont identiques. Sans cet accord, rien ne s'ouvre.

## Renouvellement

1. Un téléphone connecté propose un nouveau code. L'ancien reste valable.
2. Mêmes conséquences, même confirmation.
3. Le nouveau remplace l'ancien dans la même opération. L'ancien est effacé de la base.

## Essais répétés

Après 5 échecs depuis une même adresse, l'attente est de 1 minute, puis double à chaque échec, jusqu'à 1 heure.
L'adresse n'est gardée qu'en mémoire, sous une forme brouillée. Un redémarrage remet ce compteur à zéro :
la vraie protection reste la taille du code, impossible à deviner.
Le compte lui-même n'est jamais bloqué, sinon un tiers pourrait enfermer l'utilisatrice dehors.

## Dans l'application

| Bouton | Efface | Garde |
|---|---|---|
| Effacer ce téléphone | Suivi, journal, code de l'application et connexion de ce téléphone | Le compte en ligne, à retrouver avec le code de récupération |
| Supprimer mon compte en ligne | Le compte et tout ce que le serveur garde | Tout ce qui est sur le téléphone |

- Le code de l'application est redemandé avant de supprimer le compte, d'ajouter un téléphone ou de changer le code de récupération.
- Sans adresse de serveur, l'application garde sa démonstration et n'envoie rien. Avec une adresse, les écrans remplis de messages inventés sont fermés.
- L'ancien profil de la démonstration est seulement proposé. Il part après « Enregistrer », jamais avant.
- L'année de naissance n'est jamais envoyée : l'espace vient du serveur.
- Un code affiché n'est jamais enregistré. Si l'application se verrouille avant la fin, il faut en demander un autre.

## Droits

Une seule fonction décide (`src/droits/droits.ts`). Tout ce qui n'y est pas permis est refusé.

| Action | Sans accès | Adulte fictif | 13-17 ans fictif | Suspendu |
|---|---|---|---|---|
| Voir, exporter, supprimer son compte ; fermer ses téléphones ; retirer son profil | Oui | Oui | Oui | Oui |
| Modifier son profil | Non | Oui | Oui | Non |
| Afficher un nom choisi | Non | Oui | Non | Non |
| Lire les catégories, choisir des favoris | Non | Oui | Non, espace fermé | Non |

- L'accès vient seulement du serveur. La seule méthode est `fictive`, donnée par `npm run inviter -- adulte`. La base refuse toute autre méthode.
- Ce n'est **pas** une preuve d'âge : la vraie règle reste à décider.
- Un rôle de l'équipe n'a aucun droit sur le compte d'une personne. Les droits sur les textes sont dans [ECHANGES.md](ECHANGES.md).

## Profil et favoris

- Pseudonyme de 2 à 24 caractères, avatar, couleur, bio et nom affiché facultatifs.
- Numéros, liens, contacts, insultes et noms imitant l'équipe sont refusés dans chaque texte. Ce filtre se trompe parfois.
- Un pseudonyme est unique, sans tenir compte des accents, des majuscules et des espaces : personne ne peut se faire passer pour une autre.
- Les favoris sont facultatifs et visibles de la personne seule. Un favori comme « Contraception » reste une information sensible : le serveur la connaît.

## Export et suppression

- L'export contient tout ce que le serveur garde sur la personne, sauf les empreintes techniques.
- La suppression est immédiate et définitive : profil, textes, réactions, favoris, téléphones, code et historique partent ensemble. L'invitation reste utilisée.
- Le serveur ne peut supprimer qu'un compte dont il présente une connexion ouverte.
- Il n'existe pas encore de sauvegarde. Avant un hébergement, il faudra un journal des suppressions à rejouer après une restauration.

## Santé

Le code ne contient aucune clé de santé et n'en dérive aucune. Il est refusé là où la phrase de 12 mots est attendue, et l'inverse.
Les fichiers du compte n'importent ni la base de santé, ni le journal intime, ni la phrase de secours. Des tests le vérifient.

## Équipe

Aucune adresse, commande ou fonction ne permet d'ouvrir, de réinitialiser ou de lire un compte.
Le compte de base du serveur ne peut modifier ni une empreinte de connexion ni celle d'un code.

## Limites connues

- **Base ou serveur entièrement contrôlés :** cette personne peut falsifier une connexion. Avant un hébergement, il faudra séparer les accès, exiger deux personnes et garder une trace extérieure.
- **Code volé :** la personne qui le possède peut prendre le compte. Il faut le renouveler au moindre doute.
- **Téléphone ouvert laissé à un proche :** il ne peut ni ajouter un téléphone, ni changer le code, ni supprimer le compte sans le code de l'application. Il peut encore lire et modifier le profil et les favoris, exporter, ou déconnecter un autre téléphone. Cette protection est dans l'application, pas sur le serveur.
- **Téléphone effacé :** la connexion disparaît du téléphone, mais reste dans la liste « Mes téléphones » jusqu'à ce qu'on la ferme. Personne ne peut s'en servir.
- **Wi-Fi d'essai :** la liaison locale n'est pas chiffrée. Données fictives seulement.
- **À décider :** règle d'âge, droits exacts d'un compte suspendu, fermeture après inactivité, durée de l'historique, e-mail facultatif. Rien n'est appliqué pour l'instant.
