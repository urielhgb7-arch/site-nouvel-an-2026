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
