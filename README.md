# Site Nouvel An 2026 -> 2027 : L'Odyssée du Bifröst & Snap 3D

Site compagnon de **Minuit à l'Abri** (`https://minuit-a-labri.vercel.app/`), conçu pour le passage au **1er janvier 2027 à 00:00:00**.

## Parcours Interactif en 4 Actes (Blender 5.3 + Three.js 0.174 HDR)

1. **Acte 1 · L'Abri en Charpente PBR & Stormbreaker (Vue 1re Personne · `CHALET_AXE` -> `SUMMON_WALK`)** :
   - **Hangar nordique en charpente bois massif PBR** (fermes King-Post, chevrons, bardeaux d'ardoise givrés, lanternes suspendues, socle Asgardien en pierre et or), **18 épicéas boréaux texturés PBR** et **11 humains 3D anatomiques MPFB2** habillés en parkas d'hiver 3D (`public/assets/scene-nouvel-an.glb`).
   - **Main droite humaine 1re personne à 5 doigts** (`public/assets/fp-hand.glb`, extraite et lissée `Subsurf` depuis MPFB2) visible au premier plan avec rotation libre de la tête à `360°`.
   - **Stormbreaker 2K HDR** (`public/assets/stormbreaker.glb`) planté dans la neige : cliquer dessus fait avancer la main et déclenche la chute du Bifröst.
2. **Acte 2 · Pont Arc-en-Ciel en Vue Subjective 1re Personne & Cylindre 360° (`BIFROST_GALLERY` / `PORTAL_DIVE`)** :
   - **Vue subjective 1re personne** (zéro mannequin bouchant la vue) : on voit sa propre main droite + Stormbreaker à gauche avec le **Pont Arc-en-Ciel cristallin** et les flux parallèles du Bifröst droit devant soi, et on tourne librement la tête à `360°` (souris, tactile ou flèches clavier) pour explorer et traverser les **8 ouvertures de 2026**.
3. **Acte 3 · Le Bifröst Rentre dans le Sol & Le Gant sous le Hangar (`AURORA_GAUNTLET` -> `GAUNTLET_FPS`)** :
   - Le faisceau prismatique du Bifröst retombe du ciel et **s'enfonce dans le sol** au cœur du **Sceau Asgardien 1:1** (`public/assets/bifrost-seal.webp`) entouré des proches humains.
   - **Sous la charpente illuminée du Hangar**, le **Gant de l'Infini 2K HDR** flotte sur son socle en pierre et or, puis s'équipe directement sur **ta main 1re personne** (environnement HDR nocturne sur-mesure sans tache blanche + 6 vrais joyaux GLSL facettés) avant le **Snap**.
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
