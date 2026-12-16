# Atelier Révisions

Atelier Révisions est un script Userscripts pour Safari sur iPhone. Il propose un écran logique de 320 × 240 pixels, calibrable à 57 × 43 mm, des calculs scientifiques et une démonstration mathématique. Le mode ChatGPT utilise le site et la session Safari. Il comprend un aperçu caméra et peut transmettre la photo à sa résolution de capture au sélecteur de fichiers de ChatGPT.

## Installation sur iPhone

1. Ouvrir le [script d’installation](https://raw.githubusercontent.com/thunderk457992-boop/atelier-revisions/main/revision-iphone.user.js) dans Safari.
2. Ouvrir le menu de page de Safari, choisir **Userscripts**, puis confirmer l’installation proposée. Si Safari demande l’accès à la page brute de GitHub, l’accorder pour ce site.
3. Si une copie avait été installée manuellement, remplacer cette copie ou la désactiver si les deux apparaissent dans Userscripts.
4. Recharger [chatgpt.com](https://chatgpt.com/) et toucher **Révisions**. Le calibrage et l’historique existants sont enregistrés localement sur chatgpt.com.

Dans le bandeau de la calculatrice, **AUTO** indique le format d’affichage automatique. **RAD** est l’unité d’angle par défaut et le bandeau reflète le réglage enregistré. **MP** désigne la présentation mathématique. L’icône de batterie faible est illustrative. **IA** repère le mode ChatGPT, accessible par balayage, et **DÉMO** indique que les exercices automatiques sont actifs. Le calcul en cours et la conversation ouverte restent accessibles après chaque basculement.

Pour saisir un calcul scientifique, toucher **MP** dans le bandeau ou activer cette commande au clavier. Le lecteur d’écran la présente comme « MP — Saisir un calcul ». Écrire l’expression et valider avec la touche de retour du clavier iOS. Par exemple, `ln(exp(2)) + sqrt(9)` donne `5`.

La calculatrice reste allumée à l’ouverture. Le cycle de veille commence au retour de ChatGPT par balayage. Après 10 secondes d’inactivité, le cadre devient noir. Deux appuis rapides le réveillent et relancent le délai de 10 secondes. Quitter la calculatrice annule le délai. La démonstration continue pendant la veille et l’historique reste accessible au réveil.

Pour ajuster la taille du cadre, ouvrir le [calibrage de l’écran](https://chatgpt.com/#revision-calibrage) dans Safari. Cette adresse affiche uniquement le formulaire de calibrage quand Atelier Révisions est actif.

Dans la zone de contenu, balayer vers la gauche pour ouvrir ChatGPT et vers la droite pour revenir à la calculatrice. Les champs de saisie, les boutons et l’écran de capture gardent leurs gestes habituels.

## Démonstration mathématique

La calculatrice ouvre la **Démo pédagogique** par défaut. Au lancement, le curseur noir rectangulaire marque la ligne de saisie vide. Après 10 secondes au premier plan, l’expression s’écrit caractère par caractère et le curseur avance avec elle. Le résultat s’affiche ensuite à droite sur la ligne suivante, puis le curseur passe sous le pointillé. Une nouvelle expression commence toutes les 120 secondes.

Chaque série compte 30 opérations. La suivante commence automatiquement et les résultats précédents restent accessibles en remontant la liste. Après rechargement, la séance commence sur une ligne vide et les 120 derniers calculs du chapitre restent consultables au-dessus si le navigateur autorise le stockage local.

Les huit chapitres proposent quatre séries chacun. Le chapitre par défaut combine logarithmes, exponentielles, fractions, puissances et racines carrées. Les préférences déjà mémorisées pour le chapitre et l’activation sont conservées. Les angles des exercices de trigonométrie sont exprimés en radians.

[Audit graphique et captures à 320 × 240 pixels](captures/1.2.6.42/audit.md)

## Mode lecture ChatGPT

Après un envoi, Atelier masque la zone de saisie quand le message apparaît, que ChatGPT répond et que le brouillon est vide. En bas du cadre ChatGPT, **Lecture** libère aussi la place manuellement et **Écrire** réaffiche la saisie. Un brouillon avec du texte ou des pièces jointes reste accessible. Ouvrir **Caméra** réactive la saisie pour pouvoir joindre une nouvelle photo.

## Mises à jour depuis Safari

Ouvrir **Userscripts → Mises à jour disponibles**, lancer la recherche et installer la version proposée. Le fichier `revision-iphone.meta.js` indique la version disponible et le fichier `revision-iphone.user.js` contient le script complet. L’extension propose une mise à jour quand la version publiée est plus récente que la copie installée.

Si la recherche de mises à jour échoue, rouvrir le lien d’installation dans Safari. Les liens bruts exigent un dépôt public pour fonctionner sans authentification. [Documentation Userscripts](https://github.com/quoid/userscripts#metadata)

## Caméra

Dans le mode **ChatGPT**, toucher **Caméra** en bas du cadre. L’entrée du menu **+** de ChatGPT reste une autre voie lorsqu’elle apparaît. Autoriser Safari à accéder à la caméra lorsque l’iPhone le demande. Si la vidéo attend une interaction, toucher **Démarrer l’aperçu**. En cas de refus, ouvrir `chatgpt.com` dans Safari et vérifier **Menu de la page → Réglages du site web → Appareil photo**. Le panneau affiche l’état de l’autorisation lorsque Safari le communique et le nom de l’erreur éventuelle. [Réglages Safari](https://support.apple.com/guide/iphone/browse-the-web-privately-iphb01fc3c85/ios)

La caméra native du menu **+** et **Menu → Appareil photo iOS (plein écran)** ouvrent volontairement l’interface système. Safari gère cette interface et son affichage. La caméra intégrée utilise la résolution maximale annoncée pour la photo quand `ImageCapture` le permet, puis essaie une photo avec les réglages par défaut. Si la prise de photo est indisponible, elle capture une image à la résolution du flux vidéo. [Documentation WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)

**Capturer** ouvre la vérification de la photo. **Joindre** revient à la conversation et remet le fichier au sélecteur de ChatGPT ou à sa zone de dépôt. Atelier affiche une confirmation lorsqu’une pièce jointe portant le nom de la photo apparaît dans le brouillon. **Refaire** relance l’aperçu, et **Annuler** revient à la conversation. Si Atelier ne peut pas confirmer l’ajout, vérifier d’abord le brouillon. **Menu → Enregistrer la photo** conserve le fichier original. Tu peux ensuite le choisir via **+ → Ajouter des photos et des fichiers** dans ChatGPT. L’aperçu est indépendant de la résolution du fichier. ChatGPT applique sa propre limite de taille et peut redimensionner l’image avant analyse. [Documentation OpenAI](https://help.openai.com/en/articles/8400551-chatgpt-image-inputs-faq)

## Publier une version

Lancer les tests de veille, de réveil et de calibrage avec `node --test tests/*.test.cjs` (Node.js 22 ou ultérieur).

Augmenter `@version` dans les deux fichiers, garder leurs blocs de métadonnées identiques et publier les deux fichiers ensemble sur `main`. Les deux URLs restent stables pour les copies déjà installées.

Le cadre utilise une échelle uniforme au ratio 4:3. La cible par défaut est de 57 mm de large, soit 57 × 42,75 mm, la valeur la plus proche de 57 × 43 mm au ratio exact de l’écran de 320 × 240 pixels. Sur un iPhone 17 (460 ppi), cela correspond à 344 × 258 pixels CSS. Une cible de largeur personnalisée détermine automatiquement la hauteur aux trois quarts. Les décalages horizontal et vertical sont exprimés en pixels CSS et limités à l’espace visible. Si Safari offre moins de place, notamment avec le clavier ouvert, l’ensemble du cadre est réduit uniformément.

À la mise à jour vers la 1.2.6.48, les réglages enregistrés sont migrés une seule fois. Un calibrage effectué pour la cible de 68 mm des versions 1.2.6.46 et 1.2.6.47 est ramené à 57 mm dans la proportion 57/68. Une cible de largeur personnalisée est conservée telle quelle. Les réglages par défaut non modifiés reprennent la nouvelle valeur par défaut. Un calibrage des versions antérieures, déjà prévu pour 57 mm, est conservé. Les décalages, l’unité d’angle, l’historique et les préférences de démonstration ne changent pas.

La taille du cadre au format 57 mm est enregistrée sous une clé distincte (`atelier-revisions-iphone.display.v3`). La clé principale conserve la taille telle que la 1.2.6.47 l’avait enregistrée. Revenir à la 1.2.6.47 retrouve donc son cadre d’origine, avec l’unité d’angle, l’historique et la démonstration utilisés entre-temps. Si la 1.2.6.47 est recalibrée entre-temps, la 1.2.6.48 repart de ce nouveau calibrage.
