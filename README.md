# Atelier Révisions

Atelier Révisions est un script Userscripts pour Safari sur iPhone. Il propose un écran logique de 320 × 240 pixels, calibrable à 57 × 43 mm, des calculs scientifiques, des graphes, des suites, des statistiques et un historique local. Le mode ChatGPT utilise le site et la session Safari. Il comprend un aperçu caméra et peut transmettre la photo à sa résolution de capture au sélecteur de fichiers de ChatGPT.

## Installation sur iPhone

1. Ouvrir le [script d’installation](https://raw.githubusercontent.com/thunderk457992-boop/atelier-revisions/main/revision-iphone.user.js) dans Safari.
2. Ouvrir le menu de page de Safari, choisir **Userscripts**, puis confirmer l’installation proposée. Si Safari demande l’accès à la page brute de GitHub, l’accorder pour ce site.
3. Si une copie avait été installée manuellement, remplacer cette copie ou la désactiver si les deux apparaissent dans Userscripts.
4. Recharger [chatgpt.com](https://chatgpt.com/) et toucher **Révisions**. Le calibrage et l’historique existants sont enregistrés localement sur chatgpt.com.

Dans le bandeau de la calculatrice, **AUTO · IA** ouvre ChatGPT et **⋯** ouvre **Menu**. Le calibrage et les réglages de la démo sont accessibles directement dans ce panneau. Les graphes, les suites, les stats et l’historique sont regroupés sous **Outils de calcul**. **RAD** est l’unité d’angle par défaut et le bandeau reflète le réglage enregistré. **MP** désigne la présentation mathématique. Dans ChatGPT, **Calculatrice** ramène aux calculs. Passer d’un mode à l’autre conserve le calcul en cours et la conversation ouverte. Dans le mode Calculatrice, toucher **⋯ → Clavier scientifique** pour afficher les touches et **⋯ → Masquer le clavier** pour retrouver l’écran de calcul seul. L’icône de batterie du bandeau bleu est illustrative.

Dans la zone de contenu, balayer vers la gauche pour ouvrir ChatGPT et vers la droite pour revenir à la calculatrice. Les champs de saisie, les boutons et l’écran de capture gardent leurs gestes habituels.

## Démonstration mathématique

La calculatrice ouvre la **Démo auto** par défaut. La 1.2.6.11 réactive la démo pour les anciens réglages qui l’avaient laissée éteinte. Six lignes s’affichent aussitôt, avec le calcul à gauche et le résultat à droite. Une opération s’ajoute toutes les 60 secondes tant que la calculatrice est au premier plan. Chaque série compte 30 opérations et la série suivante commence automatiquement à l’échéance suivante. Les opérations de la série en cours restent accessibles en faisant défiler la liste.

Dans **Menu**, choisir le **Chapitre de maths**, toucher **Pause** ou **Reprendre**, ou décocher **Démo automatique**. Le choix du chapitre et l’activation sont mémorisés sur l’appareil. Les huit chapitres proposent quatre séries chacun. Les angles des exercices de trigonométrie sont exprimés en radians.

## Mode lecture ChatGPT

Après un envoi, Atelier masque la zone de saisie quand le message apparaît, que ChatGPT répond et que le brouillon est vide. Dans le bandeau, **Lecture** libère aussi la place manuellement et **Écrire** réaffiche la saisie. Un brouillon avec du texte ou des pièces jointes reste accessible. Ouvrir **Caméra** réactive la saisie pour pouvoir joindre une nouvelle photo.

## Mises à jour depuis Safari

Ouvrir **Userscripts → Mises à jour disponibles**, lancer la recherche et installer la version proposée. Le fichier `revision-iphone.meta.js` indique la version disponible et le fichier `revision-iphone.user.js` contient le script complet. L’extension propose une mise à jour quand la version publiée est plus récente que la copie installée.

Si la recherche de mises à jour échoue, rouvrir le lien d’installation dans Safari. Les liens bruts exigent un dépôt public pour fonctionner sans authentification. [Documentation Userscripts](https://github.com/quoid/userscripts#metadata)

## Caméra

Dans le mode **ChatGPT**, toucher **Caméra** dans le bandeau du cadre. L’entrée du menu **+** de ChatGPT reste une autre voie lorsqu’elle apparaît. Autoriser Safari à accéder à la caméra lorsque l’iPhone le demande. Si la vidéo attend une interaction, toucher **Démarrer l’aperçu**. En cas de refus, ouvrir `chatgpt.com` dans Safari et vérifier **Menu de la page → Réglages du site web → Appareil photo**. Le panneau affiche l’état de l’autorisation lorsque Safari le communique et le nom de l’erreur éventuelle. [Réglages Safari](https://support.apple.com/guide/iphone/browse-the-web-privately-iphb01fc3c85/ios)

La caméra native du menu **+** et **Menu → Appareil photo iOS (plein écran)** ouvrent volontairement l’interface système. Safari gère cette interface et son affichage. La caméra intégrée utilise la résolution maximale annoncée pour la photo quand `ImageCapture` le permet, puis essaie une photo avec les réglages par défaut. Si la prise de photo est indisponible, elle capture une image à la résolution du flux vidéo. [Documentation WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)

**Capturer** ouvre la vérification de la photo. **Joindre** revient à la conversation et remet le fichier au sélecteur de ChatGPT ou à sa zone de dépôt. Atelier affiche une confirmation lorsqu’une pièce jointe portant le nom de la photo apparaît dans le brouillon. **Refaire** relance l’aperçu, et **Annuler** revient à la conversation. Si Atelier ne peut pas confirmer l’ajout, vérifier d’abord le brouillon. **Menu → Enregistrer la photo** conserve le fichier original. Tu peux ensuite le choisir via **+ → Ajouter des photos et des fichiers** dans ChatGPT. L’aperçu est indépendant de la résolution du fichier. ChatGPT applique sa propre limite de taille et peut redimensionner l’image avant analyse. [Documentation OpenAI](https://help.openai.com/en/articles/8400551-chatgpt-image-inputs-faq)

## Publier une version

Augmenter `@version` dans les deux fichiers, garder leurs blocs de métadonnées identiques et publier les deux fichiers ensemble sur `main`. Les deux URLs restent stables pour les copies déjà installées.
