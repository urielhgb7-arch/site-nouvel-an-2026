# Site Nouvel An 2026 -> 2027 : L'Odyssée du Bifröst & Snap 3D

Site compagnon de **Minuit à l'Abri** (`https://minuit-a-labri.vercel.app/`), conçu pour le passage au **1er janvier 2027 à 00:00:00**.

## Parcours Interactif en 4 Actes (Blender 5.3 + Three.js 0.174 HDR)

1. **Acte 1 · L'Appel de Stormbreaker (`CHALET_AXE` -> `SUMMON_WALK`)** :
   - **Clairière, 11 proches humains 3D anatomiques (MakeHuman / MPFB2 CC0) & observateur humain 3D** (`public/assets/scene-nouvel-an.glb` et `public/assets/human-observer.glb`, générés par `blender/human_mpfb.py`).
   - **Sceau d'atterrissage Asgardien 1:1** (`public/assets/bifrost-seal.webp`, `1024x1024` entrelacs nordiques et runes Elder Futhark épousant la courbure 3D exacte de la neige avec gravure radiale incandescente, arcs électriques cyan et braises montantes).
   - **Stormbreaker 2K HDR** (`public/assets/stormbreaker.glb`, reconstruit 1:1 en 3D volumétrique sous Blender 5.3 avec métal Uru, runes Bifröst émissives et manche Groot) est planté dans la neige.
   - Cliquer sur Stormbreaker déclenche l'approche caméra, l'élévation de la hache et la chute verticale du faisceau prismatique du Bifröst.
2. **Acte 2 · Pont Arc-en-Ciel & Galerie Cylindrique 360° de 2026 (`BIFROST_GALLERY` / `PORTAL_DIVE`)** :
   - **Pont Arc-en-Ciel cristallin** horizontal sous la silhouette de l'observateur central.
   - **Lignes de lumière parallèles du Bifröst** (style *Thor: Ragnarok* : émeraude, cyan électrique, blanc chaud, or ambré, magenta sur cosmos étoilé).
   - **8 ouvertures dimensionnelles incurvées à 360°** retraçant les événements marquants de 2026 : rotation fluide à la souris, au doigt ou à la molette, et plongée interactive au clic sur chaque ouverture.
3. **Acte 3 · Aurore Boréale, Sceau Asgardien & Gant de l'Infini 2K HDR (`AURORA_GAUNTLET`)** :
   - Atterrissage sur le **sceau géométrique du Bifröst** gravé dans la neige sous une **Aurore Boréale GLSL** ondulante, avec Stormbreaker replanté à proximité.
   - **Gant de l'Infini 2K HDR** (`public/assets/infinity-gauntlet.glb`, bronze ciselé + `RoomEnvironment` PMREM + **6 cabochons 3D facettés** alignés au millimètre sur les 6 Pierres d'Infini).
4. **Acte 4 · Le Snap, la Faille Blanche 3D & les Cartes Cadeaux Amis (`SNAP_WHITE`)** :
   - Claquer des doigts déclenche l'onde énergétique des 6 Pierres, un flash blanc maîtrisé (désactivé sous `prefers-reduced-motion`), l'ouverture d'une **faille blanche 3D** dans le ciel et la grille de **6 cartes cadeaux pour les proches**.
   - Chaque carte active la **Pierre d'Infini** correspondante sur le Gant 3D pour amplifier et agrandir le vœu à l'écran, accompagnée d'effets sonores Web Audio procéduraux légers.

## Technique, Sécurité & Tests

- **Zéro CDN JS externe** : Three.js `0.174.0` (**MIT**, `public/vendor/three/LICENSE`, `GLTFLoader.js`, `RoomEnvironment.js`) servi localement.
- **CSP & En-têtes Vercel** (`vercel.json`) : `script-src 'self'`, `img-src 'self' data: blob:`, `connect-src 'self' blob:`, `nosniff`, `DENY`, `HSTS`, `COOP`.
- **Tests BDD/TDD & Audit Zen** :
  - `node --test tests/storyboard.test.mjs` (`16/16` PASS).
  - `node C:/Users/uriel/.claude/vouh-surgeon.mjs --security` (`0` alerte).
- **Pipeline Blender 1:1** :
  1. `python blender/extract_concept_textures.py`
  2. `python blender/generate_1to1_meshes.py`
  3. `"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python blender/build_1to1_blender.py`
