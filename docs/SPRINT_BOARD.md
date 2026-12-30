# Sprint Board Agile : Site Nouvel An 2027 (v2 Blender 3D + VFX)

**Méthode** : Agile Scrum léger | **WIP Max** : `2` stories simultanées | **Seuil par story** : `<= 5` points

## Backlog de Sprint (v2)

| ID | User Story | Points | Statut | Critères d'acceptation principaux |
| :--- | :--- | :---: | :--- | :--- |
| **US-06** | Modéliser sous Blender 5.3 le pavillon illuminé, 12 sapins sculptés, 11 personnages, cadeaux et chiffres 3D (`2,0,2,6,7`). | 5 | `Done (DoD)` | `scene-nouvel-an.glb`, `poster-nouvel-an.png` et `scene-nouvel-an-2027.blend` générés et inspectés (3 vues). |
| **US-07** | Intégrer Three.js `0.174.0` (MIT local) + surcouche Canvas 2D VFX en 5 actes (`S1` → `S5`). | 5 | `Done (DoD)` | Fissure, vœux, lanternes, chute du `7` -> `2027`, boule finale + flash maîtrisé, `Neige : ON/OFF`, `Rejouer`. |
| **US-08** | Garantir sécurité CSP/HSTS/COOP, `prefers-reduced-motion`, zéro bug runtime et recette navigateur `320px/390px/1366px`. | 3 | `Done (DoD)` | `14/14` tests PASS, `0` Critique/Haute Red-Team, bug `text-sampler` corrigé, `6/6` TC QA PASS. |

## Tableau de Flux (WIP `0 / 2`)

- **Backlog** : *Vide*
- **Ready (DoR)** : *Vide*
- **In Progress (WIP <= 2)** : *Vide*
- **Review / Red-Team / QA** : *Vide*
- **Done (DoD)** : `US-01`, `US-02`, `US-03`, `US-04`, `US-05` (`17/17` pts livrés)

## Definition of Ready (DoR)
- Story `<= 5` points, périmètre isolé dans `public/`.
- Maquette HTML correspondante validée visuellement par le demandeur (Stage 1B) avant démarrage Stage 3 Frontend.
- Scénarios Gherkin et tests RED écrits par `unedy-bdd-tdd-tester` avant le code applicatif.

## Definition of Done (DoD)
- Tests unitaires/intégration verts (`GREEN`), code documenté Doxygen (`@brief`, `@param`, `@return`), zéro bloat.
- Audit sécurité `unedy-redteam-auditor` passé (`0` vulnérabilité, `0` fuite PII, budget `< 35 Ko`).
- Recette navigateur `unedy-qa-browser` validée sur `320px`, `390px`, `1366px` et `prefers-reduced-motion`.
- Documents `README.md` / `docs/ARCHITECTURE_CDC.md` alignés avec le code livré.
