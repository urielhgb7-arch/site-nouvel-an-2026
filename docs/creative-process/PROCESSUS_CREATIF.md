# Dossier de Processus Créatif : Site Nouvel An 2027 (Compagnon Minuit à l'Abri)

> Rédigé en Stage 1A/1B avant toute évolution du code frontend dans `public/`. Chaque choix engage la direction artistique, l'ergonomie et la performance du site compagnon de Minuit à l'Abri (`Noel-2026`).

## 1. Décryptage, Matrice Concurrentielle & Logo Test
- **Cible & Tension Émotionnelle** : Visiteurs de `https://minuit-a-labri.vercel.app/` redirigés automatiquement à `00:00:00` le 1er janvier 2027 (familles, proches, mobinautes en soirée). L'émotion recherchée est l'émerveillement calme puis chaleureux du passage à la nouvelle année : quitter l'attente hivernale du décompte pour entrer dans un ciel ouvert porteur de vœux concrets.
- **Analyse Concurrentielle (Matrice 2×2)** :
  - *Clichés saturés du marché* : Cartes de vœux criardes surchargées de confettis néon violet/rose, GIFs lourds, comptes à rebours génériques ou sapins de Noël hors saison.
  - *Quadrant différenciant choisi* : **Contemplation céleste éditoriale et interactive** (axe *Sobriété lumineuse* × *Chorégraphie narrative en 4 actes*). Zéro sapin de Noël, zéro bruit visuel, une progression cinématographique depuis l'orbite nocturne vers des vœux sculptés en lumière.
- **Test du Logo (@AYZZ)** : Sans aucun logo affiché, l'identité de l'expérience reste immédiatement reconnaissable par la continuité poétique avec *Minuit à l'Abri* : ciel abyssal bleu nuit, lueur d'horizon terrestre dorée, typographie éditoriale chaleureuse (`Cormorant Garamond` et `DM Sans`), et transformation lente des vœux en étincelles d'or champagne sculptant `Bonne Année 2027`. Impossible à confondre avec un template SaaS ou une carte animée générique.

## 2. Métaphore Visuelle, Moodboard & Point Focal
- **Métaphore Centrale (0,5 seconde sans lire)** : **Le ciel de minuit au-dessus de la Terre**. Le visiteur plonge depuis l'obscurité étoilée vers l'arc lumineux de l'atmosphère terrestre (Acte 1), où s'écrivent des vœux pyrotechniques multicolores (Acte 2) qui se rassemblent en `2027` (Acte 3) avant d'éclore en une constellation d'étincelles `Bonne Année 2027` (Acte 4).
- **Point Focal Unique du Hero** : Le centre supérieur du ciel nocturne (canvas 100 % viewport) porte l'action narrative unique à chaque instant. Les contrôles (`Neige`, `Rejouer`, lien `Revenir à Minuit à l'Abri`) sont regroupés dans une barre discrète en pied d'écran pour ne jamais fragmenter l'attention ni empiler de cartes flottantes.
- **White Space vs Empty Space** : Le ciel noir profond autour de l'horizon et des mots lumineux constitue un *White Space* nocturne intentionnel qui amplifie le contraste des étincelles et assure la lisibilité des vœux même sur un écran `320px`. La marge basse conserve un espace de respiration dégagé autour des contrôles tactiles.

## 3. Architecture Typographique & Système Chromatique
- **Duo Typographique Choisi** :
  - *Display / Titres & Échantillonnage* : `Cormorant Garamond` (graisses `500` et `600`, repli `Georgia, serif`) avec une approche légère (`0.02em`) et une hauteur de ligne serrée (`0.98`) : évoque l'horlogerie, la poésie nocturne et les vœux imprimés sur papier de nuit, tout en offrant des pleins et déliés nets pour la lecture de `2027` et `Bonne Année 2027`.
  - *Corps, Contrôles & Interface* : `DM Sans` (graisses `400`, `500`, `600`, repli `system-ui, sans-serif`) en `clamp(0.875rem, 1.8vw, 1rem)` avec hauteur de ligne `1.5` pour garantir une lisibilité immédiate des boutons `Rejouer`, `Neige` et du lien retour sur mobile.
  - *Accentuation* : Petites capitales espacées (`0.2em`) en `DM Sans` pour les repères temporels (`1er janvier 2027 · 00:00`) et variantes chromatiques festives pour chaque vœu pyrotechnique.
- **Palette Sémantique (Ratio 60/30/10 & Contraste WCAG AA)** :
  - *Fond & Surfaces (60%)* : Bleu nuit abyssal `#050811` vers `#090E1C` et halo atmosphérique `#152544` (ciel étoilé profond, zéro halo violet SaaS).
  - *Texte & Structure (30%)* : Ivoire lunaire `#F6EFE2` (contraste `16.4:1` sur `#050811`) et surfaces HUD translucides `rgba(9, 14, 28, 0.78)` bordées de `rgba(243, 206, 123, 0.38)` (contraste UI `>= 4.5:1`).
  - *Accent Signature (10%)* : Or champagne `#F3CE7B` et blanc étincelle `#FFF5D4` pour les focus clavier (`outline: 3px solid #F3CE7B`), la lueur d'horizon et les points de `Bonne Année 2027`. Palette complémentaire dédiée aux vœux de l'Acte 2 sur fond sombre : corail festif `#FF8A94`, bleu céleste `#8FD3FF`, menthe aurore `#8EF0C4`, lavande douce `#C9B6FF`, ambre solaire `#FFD175`.

## 4. Sitemap Complet & Arc Narratif de Conversion
- **Arborescence Multi-Pages (Sitemap)** : Architecture mono-page événementielle focalisée sur la route canonique `/` (`public/index.html`) sans page superflue ni friction à minuit, reliée par lien direct retour vers l'expérience parente `https://minuit-a-labri.vercel.app/`.
- **Séquence Narrative de la Page Principale (alignée sur les 4 Actes)** :
  1. *Ouverture / Descente (Acte 1)* : Arrivée immédiate dans le ciel étoilé avec descente douce vers la courbe lumineuse de la Terre (promesse visuelle instantanée : minuit vient de sonner).
  2. *Vœux Séquencés (Acte 2)* : Des fusées multicolores éclatent une à une pour écrire des vœux courts (`Paix`, `Santé`, `Amour`, `Joie`, `Espoir`, `Sérénité`, `Réussite`) lisibles sans effort.
  3. *Convergence & Zoom (Acte 3)* : Les braises résiduelles se rassemblent avec un léger zoom avant pour former un grand `2027` structuré.
  4. *Éclosion Finale & Interaction (Acte 4)* : `2027` se déploie en `Bonne Année 2027` composé de points étincelants, accompagné de neige douce optionnelle et de salves interactives au clic ou au toucher.
  5. *Barre de Contrôle & Clôture d'Action* : Accès permanent et non intrusif au toggle `Neige`, au bouton `Rejouer` pour revivre la chorégraphie, et au lien `Revenir à Minuit à l'Abri` pour retrouver l'univers principal.

## 5. Stratégie SEO Sémantique & Technique
- **Intentions de Recherche & Mots-Clés par Page** :
  - Route `/` : intention expérientielle et partage de vœux du Nouvel An 2027. Mot-clé principal : `feux d'artifice bonne année 2027`.
  - `<title>` (54 caractères) : `Bonne Année 2027 - Feux d'artifice & vœux de minuit`
  - `<meta description>` (148 caractères) : `Célébrez le passage en 2027 sous un ciel étoilé : descente vers la Terre, vœux en feux d'artifice, neige douce et étincelles interactives.`
  - `<h1>` unique sémantique : `Bonne Année 2027` (visible en mode `prefers-reduced-motion` ou accessible aux technologies d'assistance via `.sr-only` lorsque le canvas anime le titre afin d'éviter tout doublon visuel).
- **Arbre Sémantique H1-H3 & Maillage Interne** : Un seul `<h1>` dans `<main>`, région de contrôles dans un `<nav aria-label="Contrôles de la célébration">` en pied d'écran, et lien contextuel sortant vers `https://minuit-a-labri.vercel.app/`.
- **Données Structurées JSON-LD (Schema.org)** : Schéma `WebSite` + `Event` léger embarqué dans `<head>` pour qualifier la célébration numérique du 1er janvier 2027 sans requête réseau externe.
- **Budget Core Web Vitals** : Poids total JS + CSS `< 35 Ko` non compressé, zéro dépendance npm/CDN JS, `font-display: swap` sur Google Fonts avec polices de repli système immédiates, `CLS = 0` (viewport verrouillé `100dvh`, aucune insertion tardive de bloc), `LCP < 1.2s`.

## 6. Chorégraphie Motion & Rythme Éditorial
- **Moments Signature (3 max)** :
  1. *Descente atmosphérique (`S1`)* : Défilement vertical ralenti des étoiles et apparition progressive de la courbure terrestre sur une courbe fluide `ease-out` (`cubic-bezier(0.22, 1, 0.36, 1)`).
  2. *Écriture pyrotechnique des vœux (`S2`)* : Montée balistique puis éclosion en grappe de points lisibles pendant `1.6s` avant dissolution en braises lentes.
  3. *Morphing ressort vers `2027` puis `Bonne Année 2027` (`S3-S4`)* : Convergence élastique amortie (`damping` doux sans oscillation nerveuse) accompagnée d'un zoom optique de `+16%` et d'un scintillement d'étincelles organique.
- **Courbes Physiques & Accessibilité** : Animations pilotées par delta-time borné (`dt <= 0.05s`) sur `requestAnimationFrame` à `60 fps` cible, densité adaptative sous `640px` et `DPR <= 2`. Sous `@media (prefers-reduced-motion: reduce)`, zéro flash et zéro mouvement rapide : affichage immédiat d'une scène étoilée calme avec l'horizon terrestre et `Bonne Année 2027` net.
