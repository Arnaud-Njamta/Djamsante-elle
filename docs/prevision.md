# Prévision des règles : étude et choix

## Ce que fait le calcul

`src/domain/prevision.ts` estime la durée du cycle en cours à partir des cycles notés, sur le téléphone, sans réseau.

1. Il part de ce qui est courant : un cycle autour de 28 à 29 jours, avec une longue traîne vers les cycles longs.
2. Chaque cycle noté déplace ou resserre la prévision. Un cycle compte 0,875 fois autant que le suivant : les plus récents pèsent plus.
3. Un cycle exceptionnel pèse peu (loi à queue épaisse). Un cycle environ deux fois plus long que les autres est signalé comme un oubli probable et mis de côté.
4. La fourchette est la plus petite qui contient 75 % des cas prévus par le modèle.
5. Chaque jour sans règles, les durées déjà dépassées sont écartées et la fourchette se recale. Après 90 jours, plus aucune date.

C'est un modèle bayésien calculé sur une grille : pas d'IA, pas de bibliothèque, même résultat à chaque fois.

## Mesure

- **Données** : débuts de cycles réels publiés en ligne (fichier `Menstural_cyclelength.csv`, d'origine Kaggle). Après nettoyage : 581 personnes, 2 557 cycles, 18 à 40 ans. Un cycle n'est gardé que si la durée notée correspond à l'écart entre deux dates ; les cycles de conception sont exclus.
- **Partage par personne** : 281 à 300 personnes par moitié. La première a servi aux réglages, la seconde seulement au contrôle.
- **Rejouer** : `node outils/mesure-prevision.ts cycles.json`. Les données ne sont pas dans le dépôt, car leur licence n'est pas claire.

Résultats sur la moitié **contrôle** :

| Cycles déjà notés | Prévisions | Écart moyen, origine | Écart moyen, nouveau | Dans la fourchette, origine | Dans la fourchette, nouveau | Largeur origine / nouveau |
|---|---|---|---|---|---|---|
| 2 à 3 | 349 | 3,70 j | 3,58 j | 64 % | 75 % | 6,1 / 7,6 j |
| 4 à 12 | 404 | 2,40 j | 2,10 j | 77 % | 81 % | 6,4 / 6,5 j |
| 2 à 12 | 753 | 3,01 j | 2,79 j | 71 % | 78 % | 6,3 / 7,0 j |

Différence d'écart moyen, de 2 à 12 cycles : −0,22 jour, intervalle à 95 % de −0,40 à −0,07 (tirages par personne). Avec 2 à 3 cycles, la différence n'est pas établie (−0,36 à 0,12).

## Phases et période fertile

L'ovulation est estimée 13 jours avant les règles prévues. Repère : 12,4 jours en moyenne après l'ovulation, écart type 2,4, sur 612 613 cycles ([Bull et al., 2019](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6710244/)). La période fertile ajoute 5 jours avant et 2 jours d'incertitude de chaque côté.

Elle est masquée par défaut. Elle n'existe jamais pour une mineure, sous contraception hormonale, avec moins de 3 cycles ou quand le rythme varie trop. **Elle n'a pas été mesurée** : les données ci-dessus ne contiennent pas l'ovulation.

## Limites

- **Aucune donnée d'adolescente** : pour elles, le calcul suppose plus de variations (×1,6) et garde au moins 4 jours de chaque côté. C'est une prudence, pas une mesure. Même règle pour les cycles irréguliers, le SOPK déclaré et la périménopause.
- Les personnes de l'étude sont peut-être plus régulières que les futures utilisatrices, et l'origine exacte des données n'est pas vérifiée.
- Ce n'est ni un diagnostic, ni une contraception. Un professionnel de santé doit relire ces règles avant publication.
