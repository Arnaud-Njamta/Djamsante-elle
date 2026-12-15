# Design system — DjamSanté Femme

Version vivante dans l'application : **Profil → Prototype → Design system** (`/design-system`).
Tout ce qui y est montré est rendu par les composants réels.

## Principes
1. Douceur et clarté : phrases courtes, un seul bouton principal par écran, zones tactiles ≥ 48 pt.
2. Aucune mécanique de popularité : pas de likes chiffrés, vues, abonnés, classement ni bouton « Suivre ».
   Les réactions (🤗 Je te soutiens, 🙏🏾 Merci, 🙋🏾‍♀️ Moi aussi) n'affichent jamais de nombre ; l'autrice sait seulement qu'elle a été soutenue.
3. Discrétion par défaut : anonymat proposé d'abord, mode discret qui masque le contenu communautaire de l'accueil.
4. Deux expériences : 13-17 ans (dégradé rose/violet, emojis, ton tutoiement chaleureux, pré-modération de tout) et adultes (sarcelle, sobre).
5. Jamais de photo : avatars illustrés (emoji + couleur), couvertures illustrées.
6. Le prototype se signale : contenus fictifs marqués « (exemple) » et pastille « Exemple ».

## Fondations (`src/ui/theme.ts`)
| Jeton | Clair | Sombre | Usage |
|---|---|---|---|
| primary | #5034A3 | #A996F0 | actions, liens |
| lavender | #EEE9FB | #2A2147 | fonds doux, boutons secondaires |
| teal / mint | #08796F / #D9F4EF | #5FD3C4 / #12332F | sécurité, confirmations |
| period / periodSoft | #B83A62 / #F9E3EA | #E07A9A / #3B1F2C | règles, espace ado |
| caution | #FFF3DF | #3A2C14 | avertissements |
| danger | #A03142 | #F19AA6 | urgence, suppression |

Contrastes texte ≥ 4,5:1 (WCAG AA). Rayons : carte 24, héros 28, bouton 16, puce 13.

Typographie : **Manrope** (interface, 400→800) ; **Fraunces** 600/700 (titres du magazine uniquement).
Échelle : big 32, title 28, h2 19, h3 16, body 16/24, muted 15, small 13, eyebrow 12 capitales. Mise à l'échelle tablette via `useLayout().scale`.

## Composants
| Fichier | Composants |
|---|---|
| `ui/components.tsx` | Screen, TopBar, Txt, Card, Hero, Button (primary/secondary/ghost/danger, busy, disabled), Pill, Note (info/warning/danger), Choice, Tile, ToggleRow, Divider, Grid, Section |
| `ui/kit.tsx` | ActionSheet, Segmented, CheckRow, Avatar, Steps, HScroll, Chip, SectionTitle |
| `ui/states.tsx` | useRemote, Skeleton, SkeletonCard, EmptyState, ErrorState (hors_ligne/serveur), OfflineBanner, RemoteView |
| `ui/PostCard.tsx` | PostCard, AuthorLine, RoleBadge, ReactionButton (sans compteur) |
| `ui/community.tsx` | CommunityHero (ado/adulte), CercleCard, QuestionTeaser |
| `ui/Cover.tsx`, `ui/MagCard.tsx` | Cover illustrée, MagCard (une/tile/row), DossierCard, MagMeta |
| `ui/motion.tsx` | FadeIn, PressableScale, Float (respect de « réduire les animations ») |

## États obligatoires
Tout écran qui dépend du service communautaire passe par `RemoteView` : chargement (squelette), vide, erreur serveur, hors ligne (bannière + données en cache si disponibles).
Le panneau **Profil → Scénarios de démonstration** simule : Normal, Réseau lent, Vide, Hors ligne, Erreur serveur.

## Outils d'équipe (français seulement)
- `/design-system` : ce référentiel.
- `/admin` : espace de modération (tableau de bord, file à valider avec priorité 13-17 ans, signalements, articles avec relecture éditoriale, question du jour, comptes, historique). En production : outil web séparé, comptes nominatifs, double authentification.
