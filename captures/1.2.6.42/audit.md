# Audit graphique de l’écran Calculatrice

Comparaison d’Atelier Révisions 1.2.6.41 et 1.2.6.42 dans un cadre de **320 × 240 pixels logiques**, calibrable à **57 × 43 mm**. Les proportions et la composition des calculs s’inspirent de l’écran TI. La palette ardoise et les repères **IA** et **DÉMO** identifient Atelier Révisions.

## Sources et méthode

- **Caractéristiques publiées par TI.** La fiche produit donne un écran couleur de 320 × 240 pixels, une diagonale nominale de 7 cm et une densité annoncée de 140 dpi. Les 57 × 43 mm correspondent à la cible de calibrage d’Atelier Révisions. [Fiche produit TI-83 Premium CE Édition Python](https://education.ti.com/fr/produits/calculatrices/graphiques/ti-83-premium-ce-edition-python)
- **Comportement décrit par TI.** Le guide place les modes sur la première ligne du bandeau, l’aide contextuelle sur la seconde si elle existe, et la batterie à droite. Il décrit le curseur plein rectangulaire, un curseur différent dans certains modèles MathPrint et le défilement de l’historique. Les valeurs de géométrie relevées ci-dessous viennent des illustrations du guide. [Documentation officielle](https://education.ti.com/fr/guidebook/details/fr/F7AE771670604916B66C29C240C4BBEC/83PremCE-Python) · [Écran de calcul](https://education.ti.com/html/eguides/graphing/83PremiumCE-Python/FR/content/eg_gsguide/m_key_basics/kb_the_home_screen.HTML)
- **Illustrations du guide.** Les mesures concernent les pixels incorporés au PDF, principalement les pages imprimées 8 à 10. L’illustration complète fait 324 × 244 pixels. La bordure extérieure de 2 pixels a été retirée sur les quatre côtés pour mesurer l’écran à 320 × 240. Les hauteurs de lettres correspondent à l’encre visible. [Guide utilisateur TI, PDF](https://education.ti.com/-/media/6DB4D26EF23B47FF86C0A5EE342E63DF)
- **Photographie.** La dernière photo de la calculatrice disponible dans le fil montre l’écran au repos, sous une lampe. Les quatre coins de l’écran ont été repérés et la perspective redressée à 320 × 240. La légère incertitude sur les bords et le moiré donnent une marge approximative de 1 à 2 pixels. Les valeurs RGB décrivent la photographie redressée. Une mesure de la dalle nécessiterait une référence colorimétrique. La photo personnelle reste hors du dépôt.

## Mesures de référence

| Élément | Illustration du guide TI | Estimation sur la photo |
| --- | --- | --- |
| Bandeau | 30 px de haut, gris `#525552`, texte `#FFFFFF` | Environ 30 ± 2 px. Gris bleuté photographié autour de RGB 122/123/155 |
| Texte du bandeau | `NORMAL` occupe 10 px de haut et 49 px de large. Caractères larges de 6 à 8 px, traits courants de 2 px, blancs de 2 à 3 px entre lettres et d’environ 10 px entre mots. L’accent porte la hauteur totale à 12 px | Environ 11 px d’encre sur `NORMAL`. Le moiré affecte la mesure précise des traits |
| Curseur au repos | Forme pleine rectangulaire décrite dans le guide | Environ 9 × 13 px. Son bord haut se trouve à environ 8 ± 2 px sous le bandeau |
| Expressions, marges et rythme | Dans le premier calcul de la page 8, l’opération commence à 6 px du bord gauche et 7 px sous le bandeau. Les premiers chiffres occupent environ 14 px de haut, généralement 10 px de large. Le résultat est près du bord droit, à environ 10 px, et son encre commence 6 px après la fin de l’expression | Écran au repos |
| Pointillés | Points de 2 × 2 px séparés par 4 px. Le premier trait vient 2 px après la fin de l’encre du résultat. L’intervalle entre séparateurs varie avec la hauteur des expressions | Écran au repos |
| MathPrint | Dans les exemples des pages 9 et 10, la fraction `11/2` a un trait de 2 px, un blanc d’environ 2 px de part et d’autre et des chiffres de 10 px d’encre. Le `2` en exposant occupe environ 9 à 10 px de haut. La barre supérieure de la racine mesurée fait 2 px | Écran au repos |
| Lisibilité | Le gris du bandeau avec son texte blanc donne un contraste sRGB de 7,55:1. Le fond de l’illustration est blanc `#FFFFFF` et les calculs noirs | Le fond photographié est proche de RGB 215/213/221 au centre. La dominante varie avec l’exposition et l’angle |

## Changements dans Atelier Révisions

| Élément | 1.2.6.41 | 1.2.6.42 |
| --- | --- | --- |
| Bandeau | 20 px, gris `#3D4146`, texte blanc, contraste 10,28:1 | 26 px, ardoise `#263B49`, texte `#F7FAFC`, contraste 11,10:1. Une ligne pour les modes, les repères IA et DÉMO et la batterie illustrative |
| Police du bandeau | VT323 à 15 px sur une ligne de 15 px. `NORMAL` mesure 8 px d’encre en hauteur dans la capture WebKit | VT323 à 17 px sur une ligne de 18 px. `NORMAL` mesure 10 px d’encre de haut et 39 px de large. Traits principaux de 1 à 2 px et blancs de 1 à 3 px entre lettres dans la capture |
| Fond et calculs | Blanc `#FFFFFF`, encre `#0B0B0B`, contraste 19,68:1 | Blanc froid `#F6F9FC`, encre bleu-noir `#152434`, contraste 14,90:1. Police matricielle de 22 px sur une ligne de 22 px, contre 20 px auparavant |
| Curseur vide | 10 × 10 px, bord haut à environ 5 px sous le bandeau | 9 × 14 px, bord haut à environ 8 px sous le bandeau. Noir plein. Les curseurs de démonstration et de saisie partagent les mêmes dimensions |
| Marges et lignes | 5 px sur les côtés, 1 px de marge haute et 3 px de marge basse par bloc | 7 px de marge latérale, 4 px avant la première ligne de la séance, 2 px en haut et 5 px en bas par bloc. Résultat à droite sur la ligne suivante, avec 1 px supplémentaire entre les deux lignes |
| Séparateurs | Points de 1 × 1 px tous les 4 px | Traits de 2 × 1 px espacés de 4 px sur les 306 px utiles, en gris `#8795A1` |
| Mathématiques | Fraction à 0,75 em, exposant à 0,75 em | Fraction à 0,8 em avec un filet de 1 px et des marges symétriques. Exposant à 0,76 em, relevé de 0,42 em avec 1 px d’air avant le groupe. Racine avec filet de 1 px et plus d’air autour du radicande |

Les rapports de contraste sont calculés à partir des couleurs sRGB des aplats. Sur le fichier exporté, la taille de police et la hauteur d’encre se distinguent, notamment pour les accents et les chiffres. Les trois blocs représentés ci-dessous tiennent ensemble dans le cadre. Les blocs qui contiennent une fraction prennent davantage de hauteur, avec défilement automatique de l’historique quand le cadre est rempli.

## Captures avant et après

PNG WebKit à **320 × 240 pixels chacun**, sans interpolation. Le profil mobile a servi à rendre les deux versions dans les mêmes conditions, avec un calibrage de test à 320 × 240 et un pixel de capture par pixel logique. Le réglage d’accessibilité de mouvement réduit stabilise le curseur le temps de la capture. La vérification du clignotement utilise le réglage normal.

| État | Avant · 1.2.6.41 | Après · 1.2.6.42 |
| --- | --- | --- |
| Démarrage | ![Démarrage avant](demarrage-avant-1.2.6.41.png) | ![Démarrage après](demarrage-apres-1.2.6.42.png) |
| Trois calculs | ![Calculs avant](calculs-avant-1.2.6.41.png) | ![Calculs après](calculs-apres-1.2.6.42.png) |

Les deux captures de calcul présentent la simplification de √20, la décomposition de ln(√20) et la réduction de e à la puissance 2 ln(2) − ln(5) en 4/5. Le protocole est identique pour chacune des deux versions.

## Tests de non-régression

- Les 960 opérations des huit chapitres passent une vérification symbolique ou exacte. Le rendu des 960 blocs a été contrôlé dans WebKit et Chromium. Aucun ne déborde horizontalement de la zone utile.
- Dans WebKit et Chromium, la première expression commence après 10 secondes, puis les suivantes toutes les 120 secondes. Les tests couvrent la saisie caractère par caractère, la position et l’animation du curseur, le résultat à droite, le défilement automatique, l’historique et la saisie volontaire.
- Dans WebKit avec un profil iPhone SE, deux scénarios de lancement sont restés affichés pendant 61 secondes. Après un aller-retour par balayage, dix cycles consécutifs de veille et de réveil ont abouti sans rechargement. Chaque veille est arrivée entre 10 000 et 10 034 ms, et chaque réveil a conservé l’historique, sans zoom, sélection ni focus du champ de saisie.
- Le calibrage, le balayage et la conservation du brouillon ont été contrôlés dans des profils mobiles. Les tests WebKit de caméra et de lecture ont utilisé une page ChatGPT simulée, avec un fichier de 2 048 × 1 536 transmis à sa taille de capture. Les essais de cette version se sont déroulés sur des moteurs de bureau avec profils mobiles.
