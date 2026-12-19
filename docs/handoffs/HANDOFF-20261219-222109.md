# Session Handoff — Sesion en curso

- **Timestamp (UTC):** 2026-12-19T19:42:04Z
- **Rama Git:** `docs/handoff-before-e05`
- **Commit Base:** `30b5c18`
- **Continues-From:** docs/handoffs/HANDOFF-20261219-204204.md

## 1. Objetivo Actual
- **Historia / Épica:** E01 cerrada. Arranca E05 (lanzamiento, analítica y privacidad): US-01 analítica sin cookies (#16), US-02 aviso de privacidad (#17), US-03 cabeceras y CSP (#18; tareas #47 a #49), US-04 CI y deploy (#19; tareas #50 y #51), US-05 publicar el repo (#20).
- **Tarea Atómica activa:** ninguna todavía. Existen planes de tareas solo para E05-US03 y E05-US04 (`docs/04-specs/tasks/`); US-01, US-02 y US-05 necesitan `/task-decomposer` antes de implementar.
- **Estado general:** `main` en 30b5c18, árbol limpio, sin PRs abiertos. El owner autorizó merge automático con CI verde para toda E05.


## 2. Completado y Verificado
- E01 US-01 a US-06 y sus auditorías, más los bugs pequeños #60, #67, fechas en una línea y la guarda del tag `launch` (PRs #62 a #83).
- Sobre `main`: `pnpm lint`, `pnpm typecheck`, `pnpm test -- --run` (131 tests), `pnpm build` exit 0; Playwright contra el build de producción 112 passed, 12 skipped por diseño.
- Último PR de limpieza (#83): módulos compartidos movidos a `src/app/_shared`, un solo estilo `outlineButton`, test real de Reload.


## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **Merge automático:** `gh pr merge --squash --delete-branch --match-head-commit <sha>` en cuanto los 3 jobs de CI pasan (esperar a que aparezcan: `gh pr checks --watch`). Un PR de solo docs se mergeó sin esperar los checks una vez; no repetir. Cambios en `cv.ts` siguen pidiendo OK del owner.
- **Sin offset fijo en el HTML estático:** el widget de zona horaria renderiza solo la ciudad; hora y offset salen en cliente desde la zona IANA del contenido.
- **Error boundary:** `retry()` (Next 16.2+); ruta de prueba `/e2e-boom` (404 sin `E2E=1`; Playwright arranca con `E2E=1`). Contacto de la página de error vía `ContactProvider` del layout raíz (solo email partido y URL pública, A-03).
- **Tag `launch`:** `REQUIRE_LAUNCH_TAG=true` hace fallar el build de producción sin el tag o con clon superficial; el job de deploy (#50) debe exportarlo y el tag se crea en el release (#66, abierto).
- **Verificar contra prod sin tocar el dev server del owner:** config temporal `.qa.playwright.config.ts` (`webServer: undefined`, baseURL :3400) y `next start -p 3400`; matar solo mi PID y borrar el archivo antes de `pnpm lint`.
- Next.js 16.5.3 tiene cambios incompatibles: leer `node_modules/next/dist/docs/` antes de usar sus APIs (p. ej. headers y CSP en E05-US03).


## 4. Enfoques Probados que Fallaron (No Repetir)
- `role="status"` dentro del botón Copy: rompe su nombre accesible.
- Carpeta `__e2e` para una ruta: las carpetas con `_` inicial son privadas y no enrutan.
- `hidden` para la vista inactiva: Tailwind lo fuerza con `!important`; se usa `data-inactive` bajo `@media (scripting: enabled)`.
- `git add docs` arrastra archivos sin seguimiento: añadir archivos por nombre.


## 5. Bloqueos, Riesgos y Pendientes Conocidos
- E05 necesita cuentas y secretos que el agente no puede crear: proyecto y token de Vercel, PostHog Cloud UE, secretos de GitHub Actions (`VERCEL_TOKEN`, `DIRECT_URL`, `ANTHROPIC_API_KEY`). Parar y avisar al owner cuando una tarea los exija; nunca copiar valores a docs ni a issues.
- #66 sigue abierto hasta que el job de deploy exporte `REQUIRE_LAUNCH_TAG=true`.
- `track()` es un no-op hasta E05-US01; el `$pageview` de la 404 también depende de E05-US01.
- Cambios locales de ai-swe-suite pendientes de revisión del owner (plantillas y skills sec-shield, prod-triage, project-scaffold).


## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **Descomponer E05-US01, US-02 y US-05** — Skill: `/task-decomposer` · Modelo: `[Opus]` · Archivo: `docs/04-specs/stories/e05-launch-analytics-privacy.md`
2. **E05-US03 (cabeceras, CSP, guarda de origen)** — Skill: `/api-builder` · Modelo: `[Opus]` · Archivo: `docs/04-specs/tasks/e05-us03-tasks.md` (#47, #48, #49)
3. **E05-US04 (CI y deploy)** — Skill: `/qa-verifier` · Modelo: `[Opus]` · Archivo: `docs/04-specs/tasks/e05-us04-tasks.md` (#50, #51)


## 7. Snapshot Automático de Git
### Últimos Commits
- `30b5c18 refactor(ui): shared modules out of the (cv) group, one outline button, real Reload test (#83)`
- `911707c docs: handoff after completing E01 (#82)`
- `1bdf32c fix(ui): audit findings for E01 US-04 to US-06 (#81)`
- `5a16873 feat(ui): 404 and error pages without information leaks (E01-US06-T01) (#80)`
- `d220479 feat(ui): print stylesheet for the full document (E01-US05-T02) (#79)`

### Archivos con Cambios Locales
- `?? docs/handoffs/HANDOFF-20261219-204204.md`