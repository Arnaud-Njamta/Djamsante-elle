# Visuels de phase

Six images de `assets/scenes/` : une même fleur, fermée pendant les règles, ouverte autour de l'ovulation, à demi refermée avant les règles suivantes, et un bouquet pour la communauté.

Elles sont modélisées et rendues par notre propre script (`outils/fleur.py`, Blender 5.3, moteur Cycles). Aucune photo, aucune image achetée ou copiée, aucune IA d'image : l'équipe peut les utiliser et les modifier librement.

Le fond de l'application utilise des pétales rendus par `outils/petales.py`, en deux versions (thème clair et thème sombre). Refaire : `python3 outils/petales.py petales.png 720 1440 64`.

Refaire une image : `pip install bpy` puis `python3 outils/fleur.py ovulation sortie.png 900 1080 64`.
