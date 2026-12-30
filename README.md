# Site Nouvel An 2026 → 2027 (Scène 3D Blender + Three.js + VFX)

Site compagnon de **Minuit à l'Abri** (`https://minuit-a-labri.vercel.app/`), déclenché automatiquement par redirection à minuit pile le **1er janvier 2027 (00:00:00 heure locale)**.

## Scénario en 5 actes & Direction Artistique (`60 / 28 / 9 / 3`)
- **Actifs 3D sculptés sous Blender 5.3.0** (`blender/*.py` → `blender/scene-nouvel-an-2027.blend`, `public/assets/scene-nouvel-an.glb` et `public/assets/poster-nouvel-an.png`) :
  - Clairière enneigée, **pavillon illuminé** d'accueil (guirlandes or & rubis, brasero chaleureux), **12 sapins sculptés**, cadeaux, **11 personnages hivernaux sculptés** (manteaux, écharpes, bonnets à pompon, lanterne), chiffres 3D séparés `2`, `0`, `2`, `6`, `7`.
- **Palette** : 60 % bleu nuit profond (`#060B18`), 28 % blanc givré (`#F4F7FC`), 9 % vert sapin (`#144A39`/`#2A7F62`), 3 % rouge rubis (`#D93848`/`#F0525E`) + accents champagne (`#F5CF76`).
- **Actes** :
  1. `S1_GATHERING` : rassemblement autour du pavillon illuminé sous `2026`.
  2. `S2_RIFT_WISHES` : fissure lumineuse dans l'espace-temps, lanternes célestes, éclats/cadeaux et **7 vœux** en feux d'artifice (*Heureuse Année, Paix, Santé, Amour, Joie, Espoir, Réussite*).
  3. `S3_DROP_SEVEN` : le `6` 3D s'efface tandis que le `7` 3D tombe du ciel pour former `2027`.
  4. `S4_GRAND_FINALE` : dernière grosse boule de feu d'artifice et flash chaud maîtrisé (coupé sous `prefers-reduced-motion`).
  5. `S5_EPILOGUE` : `Heureuse Année` en étincelles scintillantes au-dessus de `2027`, carte finale, clics/taps dans le ciel, `Neige : ON/OFF`, `Rejouer` et retour `Minuit à l'Abri`.

## Technique, Sécurité & Licences
- **Zéro CDN JS tiers** : Three.js `0.174.0` (**MIT**, `public/vendor/three/LICENSE`) auto-hébergé avec imports relatifs réécrits pour garder une CSP stricte (`script-src 'self'`).
- **En-têtes Vercel** (`vercel.json`) : `nosniff`, `DENY`, `no-referrer`, `CSP`, `Permissions-Policy`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`.
- **Tests BDD/TDD** : `node --test tests/storyboard.test.mjs` (`14/14` PASS).
- **Reconstruire la scène Blender** : `"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python blender/build_scene.py`.
