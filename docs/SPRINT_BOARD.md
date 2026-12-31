# Sprint Board Agile : Site Nouvel An 2027 (v3 Odyssée du Bifröst & Snap 3D)

**Méthode** : Agile Scrum multi-agents | **WIP Max** : `2` stories simultanées | **Seuil par story** : `<= 5` points

## Backlog de Sprint (v3 Marvel Bifröst & Snap)

| ID | User Story | Points | Statut | Critères d'acceptation principaux |
| :--- | :--- | :---: | :--- | :--- |
| **US-09** | Reconstruire en 3D 1:1 2K sous Blender 5.3 le Gant de l'Infini (6 Pierres) et Stormbreaker (Uru, runes, bois Groot). | 5 | `Done (DoD)` | `infinity-gauntlet.glb` et `stormbreaker.glb` 2048x2048 sans trou ni pli horizontal, rehaussés HDR + 6 joyaux 3D en Three.js. |
| **US-10** | Implémenter l'Acte 1 (Stormbreaker planté dans la neige + faisceau vertical Bifröst) et l'Acte 2 (Pont Arc-en-Ciel horizontal + stries *Ragnarok* + cylindre 360° des 8 ouvertures 2026). | 5 | `Done (DoD)` | Rotation 360° fluide drag/wheel, observateur central sur le pont, raycasting d'entrée dans chaque ouverture 2026. |
| **US-11** | Implémenter l'Acte 3 (Aurore Boréale, sceau Asgardien brûlé, Gant 2K HDR) et l'Acte 4 (Snap -> faille blanche 3D + 6 cartes cadeaux amplifiées par les Pierres + Web Audio). | 5 | `Done (DoD)` | Snap animé, grille `3x2` desktop / `1x6` mobile `320px` sans chevauchement, `16/16` tests PASS, `0` erreur console/CSP. |
| **US-12** | Générer le Concept Art du Sceau d'atterrissage Bifröst, sculpter de vrais humains 3D anatomiques MakeHuman (CC0) et rehausser le Pont Bifröst + le storytelling émotionnel en 4 actes. | 5 | `Done (DoD)` | `bifrost-seal.webp` 360° épousant le relief neigeux, `human-observer.glb` + 11 humains MakeHuman posés, narration cinématique validée. |
| **US-13** | Concevoir l'identité visuelle personnelle modulaire `VOUH` (favicon + logo) en 3 propositions (`[S1]`, `[S2]`, `[S3]`) déclinées chacune en Base 2D, Extrusion 2.5D filaire type e-freeshop et Variante Hiver (bonnet/écharpe) sur une planche HTML interactive conforme CSP avant intégration finale. | 3 | `Done (DoD)` | Choix `S1 + S9` / `P5 + P3` validé par Uriel, favicon officiel intégré, respect WCAG AA, `0` violation CSP/console. |
| **US-14** | Livrer la v17 « Le Lac & Le Sanctuaire » : écran de chargement `0% -> 100%` + opt-in musical lazy-load, playlist M4A AAC-LC 48 kbps `+faststart` liée aux 5 lanternes musicales (fondu croisé, ducking 3s, bascule festive 2027), lac bleu optique GLSL + sillage souris, cycle Soleil couchant -> Lune montante, chiffres glissants, cercle horizontal des 6 Pierres 1:1, sapins PBR mats et téléchargement PNG `1080x1440` des cartes. | 5 | `Done (DoD)` | `16/16` tests unitaires PASS, `vouh-surgeon --security` OK, `0` erreur console/HTTP et `scrollWidth <= clientWidth` sur `1366px`, `390px` et `320px`. |
| **US-15** | Finaliser la v18 : intégration des 7 vraies musiques compressées depuis `D:\Musique` en M4A `48 kbps` `+faststart`, chargement 2 temps (12 lanternes SVG + modale de choix musical direct), épuration complète du header, décompte `lining-nums tabular-nums` dans le ciel dégagé, sapins alpha-cutout ultra-mats (zéro plastique), eau FBM multi-octave sans rayures, rassemblement humain lointain, rotation libre 360° (`YXZ`) et pastilles sombres lisibles sur la neige. | 5 | `Done (DoD)` | `16/16` tests PASS, `0` erreur console/page/HTTP, `0` débordement sur `1366px`/`390px`/`320px`, lazy-audio confirmed (`0` `.m4a` avant clic). |
| **US-16** | Chiffrer en AES-256-GCM les 9 cartes personnelles 2027 (`public/cards/*.enc`, `scripts/build-cards.mjs`, `public/js/crypto.mjs`), créer les 9 cadres Shadowbox 3D personnalisés (couleurs, stickers VIP neutres, illustrations dédiées, **1 seule Pierre dédiée** au lieu de 6 en vue lien personnel), intégrer le favicon officiel `VOUH S1` (`P5` / `P3`) et assurer zéro fuite PII dans `public/`. | 5 | `Done (DoD)` | `26/26` tests PASS, `0` alerte `vouh-surgeon --security`, Red-Team `0` Critique/Haute, QA Navigateur `1366px` + `320px` `0` erreur console/CSP/HTTP et `0` chevauchement. |

## Tableau de Flux (WIP `0 / 2`)

- **Backlog** : *Vide*
- **Ready (DoR)** : *Vide*
- **In Progress (WIP <= 2)** : *Vide*
- **Review / Red-Team / QA** : *Vide*
- **Done (DoD)** : `US-09`, `US-10`, `US-11`, `US-12`, `US-13`, `US-14`, `US-15`, `US-16`
