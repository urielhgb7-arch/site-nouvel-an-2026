# Architecture & Cahier des Charges v3 : Odyssée du Bifröst & Snap 2027

**Projet** : `site-nouvel-an-2026` (compagnon de *Minuit à l'Abri*, `https://minuit-a-labri.vercel.app/`)
**Pipeline 3D** : Reconstruction volumétrique 1:1 **Python + Blender 5.3.0** (`2048x2048` WebP PBR : Albedo, Normal Map multi-échelle, ORM, Emissive) -> Rendu WebGL temps réel **Three.js 0.174.0 (MIT local + PMREM HDR `RoomEnvironment`)** + **Shaders GLSL sur-mesure** + **Web Audio API**.

---

## 1. Direction Artistique & Fidélité Visuelle

- **Artefacts 3D 1:1 (`public/assets/`)** :
  - `stormbreaker.glb` (`1,75 Mo`) : tranchant Uru poli, runes Bifröst cyan/violet émissives, manche organique en bois de Groot sans trou de silhouette.
  - `infinity-gauntlet.glb` (`3,14 Mo`) : armure bronze/or ciselée lissée sans pli horizontal, paume gravée et 6 Pierres d'Infini rehaussées en Three.js par **6 cabochons `OctahedronGeometry` `MeshPhysicalMaterial` (`clearcoat: 1.0`)** positionnés aux coordonnées locales glTF exactes.
  - `scene-nouvel-an.glb` (`7,08 Mo` instancié) : **Hangar nordique en charpente bois massif PBR** (poutres chanfreinées, fermes King-Post, chevrons, bardeaux d'ardoise givrés, socle Asgardien du Gant), **18 épicéas boréaux PBR** à 14 couronnes et **11 humains MPFB2 (extension BYUNA)** habillés en parkas d'hiver 3D.
  - `fp-hand.glb` (`308 Ko`) : main droite humaine MPFB2 à 5 doigts lissée Catmull-Clark + manche en drap de laine PBR pour la **vue subjective 1re personne**.
  - `bifrost-seal.webp` (`304 Ko`, `1024x1024`) : Sceau d'atterrissage Asgardien 1:1 où le faisceau du Bifröst s'enfonce dans le sol (`y < 0`) au milieu des proches humains.
  - **Rendu Three.js HDR Nocturne (`buildCinematicNightEnv`)** : remplace `RoomEnvironment` par une scène HDR nocturne sur-mesure (aurore émeraude/cyan + lanternes ambrées) éliminant toute tache blanche sur le bronze du Gant de Thanos, accompagnée d'un shader GLSL de joyaux facettés (`createInfinityJewelMaterial`).
- **Esthétique du Bifröst (`public/js/bifrost-shaders.js`)** :
  - Fidèle à *Thor: Ragnarok* et au concept art validé : **lignes de lumière parallèles ultra-rapides** (vert émeraude `#2BFF98`, cyan `#26E6FF`, blanc chaud `#FFF8EA`, or `#FFB340`, magenta `#FF4FA3` sur vide spatial étoilé), **Pont Arc-en-Ciel cristallin** horizontal, silhouette mate de l'observateur central et **cylindre panoramique 360°** de 8 ouvertures incurvées.

---

## 2. Architecture Modulaire (`public/js/`)

| Module | Rôle technique |
| :--- | :--- |
| `bifrost-shaders.js` | Shaders GLSL du Pont Arc-en-Ciel, des stries parallèles du Bifröst, des 8 portails incurvés 360°, de l'observateur central et rehaussement PBR/joyaux 3D des modèles GLB. |
| `bifrost-world.js` | Scène Three.js multi-actes (`CHALET_AXE`, `SUMMON_WALK`, `BIFROST_GALLERY`, `PORTAL_DIVE`, `AURORA_GAUNTLET`, `SNAP_WHITE`), éclairage HDR `RoomEnvironment`, raycasting 3D, aurore boréale GLSL, sceau Asgardien au sol et faille blanche 3D. |
| `events-2026.js` | Données immuables (`Object.freeze`) des 8 événements marquants de 2026 et des 6 cartes cadeaux 2027 associées aux 6 Pierres d'Infini. |
| `fireworks.js` | Contrôleur UI accessible, navigation directe par chapitres, drag/wheel 360°, modales d'ouverture 2026 et d'amplification par Pierre d'Infini, synthèse sonore Web Audio. |
| `sky-vfx.js` / `timeline.js` / `config.js` / `text-sampler.js` | Particules célestes 2D, neige commutable (coupée automatiquement dans l'espace du Bifröst) et machine à états testée unitairement. |

---

## 3. Sécurité, Performance & Accessibilité

- **CSP Production (`vercel.json`)** : `default-src 'self'; script-src 'self'; img-src 'self' data: blob:; connect-src 'self' blob:` permettant le décodage natif des textures WebP embarquées dans les `.glb` par `GLTFLoader` sans aucun script tiers.
- **Budget Code Applicatif (`public/js/*.js` + `public/css/*.css`)** : `~87 Ko` non compressé (`< 92 Ko` vérifié par test automatisé), zéro dépendance npm runtime, zéro `innerHTML`/`eval`.
- **Responsive & A11y (`320px` -> `1366px+`)** : grille de cartes adaptative (`3x2` desktop, `2x3` tablette, `1x6` mobile `320px` sans débordement horizontal ni chevauchement des onglets), boutons `>= 44px`, `aria-live="polite"`, respect intégral de `prefers-reduced-motion: reduce`.
