# Architecture & Cahier des Charges v2 : Nouvel An 2027 (Scène 3D Blender + VFX)

**Projet** : `site-nouvel-an-2026` (compagnon de *Minuit à l'Abri*, `https://minuit-a-labri.vercel.app/`)
**Pipeline** : Modélisation 3D **Blender 5.3.0** (`blender/*.py` -> `public/assets/scene-nouvel-an.glb` + `poster-nouvel-an.png`) -> Rendu temps réel **Three.js 0.174.0 (MIT, auto-hébergé)** + surcouche **Canvas 2D VFX**.

---

## 1. Direction Artistique (`60 / 28 / 9 / 3`)
- **60 % Bleu nuit profond** (`#060B18` -> `#0E1A35`) : ciel étoilé, espace-temps, atmosphère hivernale.
- **28 % Blanc givré & lumière** (`#F4F7FC` / `#D6E0F0`) : neige, étoiles, fissure lumineuse, chiffres `2`, `0`, `2`, typographie lisible.
- **9 % Vert sapin nocturne** (`#144A39` / `#2A7F62`) : 12 sapins sculptés sous Blender encadrant la clairière.
- **3 % Rouge rubis / braise** (`#D93848` / `#F0525E`) : lanterne de faîtage, manteaux/écharpes, cœur de la fissure et bouquet final (ponctué d'or champagne `#F5CF76`).

---

## 2. Scénario en 5 Actes (`timeline.js`)

| Acte | Identifiant | Durée | Comportement 3D (Blender/Three.js) & VFX (Canvas 2D) |
| :--- | :--- | :--- | :--- |
| **Acte 1** | `S1_GATHERING` | `0.0s` à `5.5s` | Clairière enneigée, pavillon d'accueil illuminé, 12 sapins sculptés, cadeaux, 11 personnages rassemblés tournés vers le ciel (`202` givré + `6` bleu-acier). Neige légère optionnelle. |
| **Acte 2** | `S2_RIFT_WISHES` | `5.5s` à `19.5s` | Une **fissure lumineuse** s'ouvre dans le ciel au-dessus du pavillon, libérant éclats/petits cadeaux lumineux, **lanternes célestes** montant depuis la foule, et **feux d'artifice colorés écrivant les 7 vœux un par un** (*Heureuse Année, Paix, Santé, Amour, Joie, Espoir, Réussite*). |
| **Acte 3** | `S3_DROP_SEVEN` | `19.5s` à `24.5s` | Le **`6` 3D s'effrite et disparaît**, tandis que le **`7` 3D doré-rubis tombe du ciel** comme une comète enflammée et s'emboîte à côté de `202` pour former **`2027`**, avec onde de choc et légère secousse caméra. |
| **Acte 4** | `S4_GRAND_FINALE` | `24.5s` à `31.0s` | Salves rapides + courte pause -> **dernière grosse boule de feu d'artifice** montant très haut -> **explosion géante lumineuse** (flash chaud maîtrisé, coupé sous `prefers-reduced-motion`) et pluie d'étincelles. |
| **Acte 5** | `S5_EPILOGUE` | `31.0s+` | Message final **`Heureuse Année 2027`** en étincelles scintillantes au-dessus de la scène 3D vivante, mini-carte discrète de vœu (*« Santé, paix, réussite... et surtout de l'argent »*), salves au clic/tap, `Neige : ON/OFF`, `Rejouer`, lien `Minuit à l'Abri`. |

---

## 3. Contraintes Sécurité, Performance & Accessibilité
- **Zéro CDN JS tiers** : `three.module.min.js`, `three.core.min.js`, `GLTFLoader.js`, `BufferGeometryUtils.js` (licence **MIT**, copie locale + `LICENSE` dans `public/vendor/three/`). Imports relatifs réécrits pour garder la CSP stricte `script-src 'self'` dans `vercel.json`.
- **Budget code applicatif propre (`public/js/*.js` + `public/css/*.css`)** : `< 45 Ko` non compressé (hors librairie vendor MIT et assets 3D/images `public/assets/`).
- **Repli WebGL & Mouvement réduit** : si WebGL est indisponible ou `prefers-reduced-motion: reduce`, affichage instantané de `public/assets/poster-nouvel-an.png` net + message `Heureuse Année 2027` + contrôles accessibles sans flash.
- **Responsive & Accessibilité** : zéro débordement à `320px`, `390px`, `1366px`, cibles `>= 44px`, `:focus-visible`, `aria-live="polite"`, `aria-pressed` sur `Neige`, zéro `innerHTML`/`eval`.
