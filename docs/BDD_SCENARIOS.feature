# language: fr
Fonctionnalité: Scène 3D Nouvel An 2027 (Blender + Three.js + VFX)
  En tant que visiteur arrivant à minuit depuis Minuit à l'Abri
  Je veux vivre le passage de 2026 à 2027 dans une clairière hivernale illuminée
  Afin de partager un moment festif fluide sur PC et mobile

  Scénario: Acte 1 - Rassemblement autour du pavillon illuminé et des sapins sculptés
    Étant donné que la scène se charge dans le navigateur
    Quand la séquence démarre à 0 ms
    Alors l'acte courant est "S1_GATHERING"
    Et la scène 3D GLB contient le pavillon illuminé, les sapins, les personnages, les cadeaux et les chiffres 2, 0, 2, 6, 7

  Scénario: Acte 2 - Fissure dans l'espace-temps et vœux en feux d'artifice
    Étant donné que le temps écoulé entre dans S2_RIFT_WISHES
    Quand la fissure s'ouvre au-dessus du pavillon
    Alors les 7 vœux s'enchaînent un par un avec des couleurs distinctes
    Et la progression de la fissure varie de 0 à 1 sans débordement

  Scénario: Acte 3 - Effacement du 6 et chute du 7 depuis le ciel
    Étant donné que la séquence atteint S3_DROP_SEVEN
    Quand le temps progresse dans l'acte 3
    Alors le chiffre 6 disparaît progressivement et le chiffre 7 descend du ciel pour rejoindre 202 et former 2027

  Scénario: Acte 4 - Bouquet final aveuglant maîtrisé
    Étant donné que la séquence atteint S4_GRAND_FINALE
    Quand la dernière grosse boule explose
    Alors un flash chaud borné dans [0, 0.88] éclaire la scène puis retombe doucement vers S5_EPILOGUE
    Et ce flash reste strictement à 0 si prefers-reduced-motion est actif

  Scénario: Acte 5 - Epilogue, Neige optionnelle, Rejouer et accessibilité
    Étant donné que le visiteur est sur la page finale
    Quand il clique sur "Neige" ou double-clique sur "Rejouer"
    Alors l'état neige bascule sans casser la séquence et Rejouer repart proprement à S1_GATHERING
    Et tous les contrôles respectent 44px minimum, CSP stricte, zéro erreur DOM dangereuse

  # Annexe BDD (US-16) : Cartes Privées Chiffrées AES-256-GCM, 1 Pierre Dédiée & Zéro Fuite PII

  Scénario: Chiffrement et déchiffrement aller-retour AES-256-GCM avec contrôle AAD du cardId
    Étant donné un message privé et un identifiant de carte anonyme "card-a1b2c3"
    Quand la carte est chiffrée avec une clé aléatoire de 256 bits via encryptCardPayload
    Alors decryptCardPayload restitue exactement la charge utile d'origine avec le même cardId et la même clé
    Et decryptCardPayload échoue si le cardId AAD est altéré, si la clé est tronquée ou si l'en-tête de version est invalide

  Scénario: Validation du fragment privé #c=<id>.<cle> sans fuite dans l'URL serveur
    Étant donné un lien contenant le fragment "#c=<id>.<cle>"
    Quand parseFragmentLink analyse le fragment
    Alors il extrait un cardId alphanumérique sain et une clé de 32 octets
    Et tout fragment contenant une traversée de chemin, une clé tronquée ou une syntaxe invalide est rejeté

  Scénario: Personnalisation à 1 seule Pierre dédiée et 9 styles neutres WCAG AA
    Étant donné les 9 styles neutres autorisés dans ALLOWED_STYLES et CARD_THEMES_2027
    Quand un thème est appliqué à une carte privée via computeWrappedTheme
    Alors la vue affiche une seule Pierre dédiée (stoneSlug unique) et des stickers VIP existants dans public/assets/vip/
    Et le contraste texte/fond respecte WCAG AA (>= 4.5:1) sur chacun des 9 styles neutres

  Scénario: Export PNG haute définition de la carte personnalisée à 1 Pierre
    Étant donné une carte privée déchiffrée avec son thème neutre et sa Pierre dédiée
    Quand le destinataire déclenche le téléchargement PNG sur carte.html
    Alors l'export génère une image PNG incluant uniquement la Pierre dédiée et le thème associé

  Scénario: Compilation hors-ligne build-cards.mjs vers .enc anonymes, LIENS.md et liens.csv protégé
    Étant donné un fichier source cartes.json contenant des messages privés et des cellules CSV sensibles (=, +, -, @)
    Quand scripts/build-cards.mjs compile les cartes vers un dossier temporaire
    Alors chaque carte est écrite dans un fichier .enc anonyme déchiffrable par son lien #c=<id>.<cle>
    Et les anciens .enc sont nettoyés par défaut sauf lorsque l'option --keep est active
    Et LIENS.md contient les liens complets tandis que liens.csv neutralise toute injection de formule CSV

  Scénario: Favicon officiel VOUH S1 et zéro fuite PII dans public/
    Étant donné les pages public/index.html et public/carte.html et l'ensemble des fichiers de public/
    Quand le code source et les noms de fichiers publics sont audités
    Alors le favicon officiel VOUH S1 Interlock est présent sur l'accueil et sur carte.html
    Et aucun prénom ou surnom privé ne figure en clair dans les fichiers .js, .css, .html de public/ ni dans public/assets/vip/ ou public/cards/
