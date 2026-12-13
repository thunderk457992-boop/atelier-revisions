# Comparaison graphique 1.2.6.45

Les glyphes matriciels sont dérivés de la police VT323 intégrée au script. Chaque glyphe est rasterisé puis reconstruit avec des cellules carrées. Le texte courant utilise une grille de 22 pixels et les petits caractères une grille de 16 pixels. Les fractions et exposants utilisent des tailles entières. Le curseur et la racine utilisent des coordonnées entières.

La résolution logique est de 320 × 240 pixels. Le calibrage physique conserve la mise à l’échelle nécessaire aux 57 × 43 mm. Cette mise à l’échelle peut introduire un lissage supplémentaire selon le navigateur et la densité de l’écran.

Captures Chromium à un pixel de capture par pixel logique, avec mouvement réduit pour stabiliser le curseur.

| État | 1.2.6.44 | 1.2.6.45 |
| --- | --- | --- |
| Démarrage | ![Avant](avant-demarrage.png) | ![Après](apres-demarrage.png) |
| Calculs | ![Avant](avant-calculs.png) | ![Après](apres-calculs.png) |

Les tests couvrent les dimensions, trois opérations progressives identiques, l’absence de débordement horizontal et l’absence de veille au lancement après plus de quatre minutes de temps simulé. Les deux tests de régression de veille et de réveil passent également. La vérification visuelle sur Safari iPhone reste nécessaire.
