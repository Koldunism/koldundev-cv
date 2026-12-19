# Session Handoff — Sesion en curso

- **Timestamp (UTC):** 2026-12-19T19:31:39Z
- **Rama Git:** `docs/handoff-e01-complete`
- **Commit Base:** `1bdf32c`
- **Continues-From:** docs/handoffs/HANDOFF-20261219-203139.md

## 1. Objetivo Actual
- **Historia / Épica:** E01 (CV core) completa: US-01 a US-06 mergeadas, con QA y auditoría hechas en cada una.
- **Tarea Atómica activa:** ninguna. Siguiente bloque: E05-US04 (CI/deploy) o E03 (Ask my CV), a decidir con el owner.
- **Estado general:** el sitio es una página estática completa (header, vista summary y deep con toggle sincronizado con la URL, widget de zona horaria, contacto, impresión, 404 y error). No está desplegado.


## 2. Completado y Verificado
- Sobre `main` 1bdf32c: `pnpm lint`, `pnpm typecheck`, `pnpm test -- --run` (131 tests), `pnpm build` exit 0; Playwright contra el build de producción: 112 passed, 12 skipped por diseño, dos ejecuciones iguales.
- Chromium real a 375 y 1440 px: sin errores de consola ni de red inesperados, sin overflow, CLS 0 en contacto y widget.
- Auditorías `/code-auditor`: US-02, US-03 y US-04..06 con 0 bloqueantes; los importantes están resueltos (PR #68, #71, #81).
- Bugs pequeños cerrados: #60 (teléfono), #67 (DocMeta en el contenido), fecha en una línea; #66 con la guarda de build (falta el cableado en CI).


## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **Sin offset fijo en el HTML estático:** el widget de zona horaria renderiza solo "Barcelona"; el offset y la hora salen en cliente desde la zona IANA (`location.timezone` del contenido). Un UTC+1 congelado en el build sería falso en verano.
- **`<main>` y `<footer>`:** el footer va fuera de `<main>` para ser el `contentinfo` de la página.
- **Copy email:** la etiqueta cambia a "Copied ✓" y un `role="status"` `sr-only` siempre montado anuncia el cambio. Un `status` dentro del botón rompía su nombre accesible.
- **Error boundary:** usa `retry()` (Next 16.2+), no `reset()`. La ruta de prueba es `/e2e-boom` (una carpeta con `_` inicial no enruta) y responde 404 sin `E2E=1`; Playwright arranca el servidor con `E2E=1`.
- **Contacto en la página de error:** `ContactProvider` en el layout raíz entrega solo email partido y URL pública (A-03).
- **Merges:** el owner autorizó merge automático con CI verde y `--match-head-commit`. Los cambios en `cv.ts` siguen necesitando su OK.
- **Verificar contra prod sin tocar su dev server:** config temporal `.qa.playwright.config.ts` con `webServer: undefined` y `next start -p 3400`; borrarla antes de `pnpm lint`.


## 4. Enfoques Probados que Fallaron (No Repetir)
- `role="status"` dentro del botón Copy: el botón pierde su nombre accesible.
- Carpeta `__e2e` para la ruta de prueba: es privada y no enruta.
- `hidden` para ocultar la vista inactiva: el preflight de Tailwind lo fuerza con `!important`; se usa `data-inactive` bajo `@media (scripting: enabled)`.


## 5. Bloqueos, Riesgos y Pendientes Conocidos
- Sin bloqueos activos. Sitio sin desplegar (sin enlace de Vercel).
- #66 sigue abierto: el job de deploy (E05-US04-T01, #50) debe exportar `REQUIRE_LAUNCH_TAG=true` y documentar el tag `launch`.
- `track()` es un no-op hasta E05-US01; el `$pageview` de la 404 también espera a E05-US01.
- Menores de auditoría sin hacer: test de Reload que pruebe un reintento real, clase de botón duplicada y módulos compartidos dentro del grupo `(cv)`.
- Cambios locales de ai-swe-suite pendientes de revisión del owner (plantillas y skills sec-shield, prod-triage, project-scaffold).


## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **Elegir el siguiente épico con el owner** — E03 (Ask my CV, el diferenciador) o E05-US04 (pipeline y deploy para publicar lo que ya hay). Skill: `/api-builder` para E03-US01-T01 (#35) o `/qa-verifier` para #50 · Modelo: `[Opus]` en ambos · Archivo: `docs/04-specs/tasks/e03-us01-tasks.md` o `docs/04-specs/tasks/e05-us04-tasks.md`


## 7. Snapshot Automático de Git
### Últimos Commits
- `1bdf32c fix(ui): audit findings for E01 US-04 to US-06 (#81)`
- `5a16873 feat(ui): 404 and error pages without information leaks (E01-US06-T01) (#80)`
- `d220479 feat(ui): print stylesheet for the full document (E01-US05-T02) (#79)`
- `6efad0e feat(ui): contact actions, assembled-in-browser email and document footer (E01-US05-T01) (#78)`
- `a1f2a59 feat(ui): TimezoneWidget with reserved height (E01-US04-T02) (#77)`

### Archivos con Cambios Locales
- `?? docs/handoffs/HANDOFF-20261219-203139.md`