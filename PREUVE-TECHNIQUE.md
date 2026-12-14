# DjamSanté Femme — preuve technique sécurité (Android)

Semaines 3–4 du planning : on vérifie le socle de sécurité avant d'écrire les écrans métier.
Ce n'est pas encore l'application : c'est un banc d'essai.

## Ce qui est prouvé

| Exigence | Où | Comment |
|---|---|---|
| SEC-01 Clé de données aléatoire de 256 bits, gardée dans le coffre du téléphone | `src/security/keyManager.ts` | test Node + scénario sur téléphone |
| SEC-02 PIN vérifié par Argon2id salé, jamais utilisé comme clé | `src/security/pin.ts` | test Node + mesure du temps sur téléphone |
| SEC-03 Attentes après 5 erreurs (30 s, 1 min, 5 min, 15 min, 1 h), compteur qui survit au redémarrage, effacement à 10 erreurs en option | `src/security/lockout.ts`, `pinGuard.ts` | test Node + écran de verrouillage |
| SEC-04 Phrase de récupération de 12 mots (BIP39 français) qui protège une copie de la clé en AES-256-GCM | `src/security/recovery.ts` | test Node + scénario sur téléphone |
| SEC-05 Verrouillage au passage en arrière-plan et après 2 min sans activité | `src/security/autoLock.ts`, `src/ui/LockGate.tsx` | test Node + vérification à la main |
| SEC-06 Effacement : base, -wal, -shm, -journal, fichiers, secrets ; un effacement partiel est signalé | `src/security/wipe.ts` | test Node + scénario sur téléphone |
| SEC-T01 Aucun texte en clair sur le disque, journal WAL compris | `src/security/sqlcipher.ts` | test Node sur vrai fichier SQLCipher 4 + lecture octet par octet sur téléphone |
| SEC-T02 Une autre clé ne lit rien | idem | test Node + téléphone |
| SEC-08 Capture d'écran et aperçu des applications récentes bloqués | `src/app/_layout.tsx` | vérification à la main |
| Sauvegarde Android désactivée, permissions de stockage et de superposition retirées | `app.json` | vérifié dans le manifeste généré |

## Lancer les tests sur ordinateur

```
npm install
npm test          # 17 tests (node --test)
npm run typecheck
```

## Sur le téléphone

1. Installer l'APK (autoriser les « sources inconnues »).
2. Section 1 : choisir un code. Noter le temps de calcul affiché.
3. Section 2 : « Lancer la preuve », puis « Partager le rapport » (il ne contient ni clé, ni code, ni donnée).
4. Section 3 : capture d'écran, applications récentes, 2 minutes d'inactivité, 5 mauvais codes.
5. Fermer complètement l'application, la rouvrir, relancer la preuve : SEC-01 doit dire « retrouvée ».

Le plus utile : faire l'essai sur un téléphone d'entrée de gamme (2–3 Go de RAM, Android 8 à 10).
La mesure Argon2id décide des paramètres définitifs : cible sous 1 s par vérification.

## Limites connues

- APK signé avec la clé de débogage : à usage de test seulement, pas pour le Play Store.
- Argon2id est calculé en JavaScript pur : s'il est trop lent sur Hermes, passer à un module natif.
- Biométrie hors périmètre de cette preuve.
