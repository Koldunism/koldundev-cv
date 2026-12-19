# Session Handoff — Sesion en curso

- **Timestamp (UTC):** 2026-12-19T21:21:09Z
- **Rama Git:** `docs/handoff-e05`
- **Commit Base:** `3d8e64c`
- **Continues-From:** docs/handoffs/HANDOFF-20261219-222109.md

## 1. Objetivo Actual
- **Historia / Épica:** E05 (lanzamiento, analítica y privacidad). US-01 (#16), US-02 (#17), US-03 (#18, T01–T03), US-04 (#19, T01 y T02) y la parte automatizable de US-05 (#20) están mergeadas en `main`.
- **Tarea Atómica activa:** ninguna. Lo que queda depende del owner (cuentas y secretos externos) o de la épica E03.
- **Estado general:** E01 y E05 completas en código. `main` en `3d8e64c`, sin PRs abiertos. Issues #16 y #17 cerradas; #18, #19, #20, #49 y #66 siguen abiertas a propósito (con comentario de estado).

## 2. Completado y Verificado
- PR #88 `write-build-metrics` + schema Zod `BuildMetrics`; #89 `ci.yml` reordenado (quality → lighthouse → e2e → security → metrics → evals → deploy), `lighthouserc.json` (4 categorías ≥ 0.95), `vercel.json`, gitleaks sobre todo el historial; #90 PostHog sin cookies cableado a `track()`; #91 `/privacy` y frase del pie; #92 `pnpm prepublish:check` (también paso de CI) y `docs/05-release/publish-checklist.md`.
- Verificación final sobre la rama de #92: `pnpm lint`, `pnpm typecheck` exit 0; 209 tests unitarios; E2E 144 passed (12 skipped por diseño); `prepublish:check` exit 0; actionlint limpio; CI con los 3 jobs originales en SUCCESS más lighthouse y metrics.
- Navegador real (Chromium 375 y 1440): `/privacy`, `/` y 404 sin overflow, un solo h1; el único error de consola/red es el 404 esperado. Lighthouse local sobre el build de producción: performance 0.99, accessibility 1, best-practices 1, SEO 1.
- gitleaks sobre 85 commits: sin hallazgos. `git log --all -- source/`: vacío.

## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **CSP con hashes post-build** (confirmada por el owner): `scripts/apply-csp-hashes.ts` parchea `.next/routes-manifest.json` justo tras `next build`; los hashes cambian en cada build, así que debe correr en el mismo build (`pnpm build` ya lo encadena).
- **Analítica:** `posthog-js` se importa de forma dinámica solo si hay clave `phc_…` y host exactamente `https://eu.i.posthog.com`; si no, analítica apagada y ni se descarga. Opciones en `POSTHOG_OPTIONS` (cookieless always, person_profiles never, sin autocapture/replay/flags). Los bots se filtran salvo en el build E2E (`NEXT_PUBLIC_ANALYTICS_ALLOW_BOTS`). Un test fuente prohíbe `identify/alias/group` y que otro módulo importe `posthog-js`.
- **Fixture E2E compartido** (`tests/e2e/fixtures.ts`): todos los specs usan un build con PostHog configurado y el host de terceros se intercepta con 200 vacío; el build E2E usa una clave falsa.
- **Privacidad:** `src/modules/privacy/domain/privacy-policy.ts` es la fuente única (90 días, sin cookies, proveedores, frase del pie). E03-US04 debe importar `QUESTION_RETENTION_DAYS`. No se afirma región de Neon porque ningún ADR la decide.
- **Zod fuera del bundle cliente:** `citableIdsOf` vive en `profile/domain/citable-ids.ts` porque importar el schema desde el DTO metía Zod en el navegador y su sonda `Function("")` rompía la CSP (Lighthouse lo detectó).
- **Deploy condicionado:** el job `deploy` solo corre en push a `main` con la variable de repo `DEPLOY_ENABLED=true`, para que `main` no falle antes de que el owner configure Vercel. `vercel.json` desactiva el deploy automático de Git. Evals solo en push a `main` y manual.
- **Lighthouse:** los reportes se escriben en `.lighthouseci` (el upload de artefactos los sube con `include-hidden-files`); usar otro directorio no funciona, lhci vuelca ahí igualmente.

## 4. Enfoques Probados que Fallaron (No Repetir)
- Claves de ejemplo con aspecto real (`phc_AbCdEf…`) en tests: gitleaks las marca y, como está en el historial de la rama, hubo que reescribir mi commit. Usar valores obviamente falsos (`phc_test_key_0000000000`).
- Patrón de teléfono sobre el cuerpo crudo de las peticiones de PostHog: falsos positivos con timestamps y UUID; se escanean solo los valores string de las propiedades, excluyendo las claves del SDK.
- Hacer clic antes de que PostHog termine de inicializar pierde el evento (carga diferida): los E2E esperan primero el `$pageview`.
- `pnpm test --coverage` incluía los `.ps1` de `scripts/hooks` y los parseaba como JS; se acotó `coverage.include` a `*.ts/tsx`.
- Un job de CI que ejecuta un script TS con Zod necesita `pnpm install` (el job `metrics` falló sin él).

## 5. Bloqueos, Riesgos y Pendientes Conocidos
- **Owner (cuentas/secretos que no puedo crear):** proyecto Vercel; secretos de GitHub `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `DIRECT_URL`, `ANTHROPIC_API_KEY`; variables de Vercel `SITE_URL`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com` (en build) y activar cookieless en PostHog; tope de gasto en Anthropic; `git tag launch <sha>` + push; variable `DEPLOY_ENABLED=true`. Nunca copiar valores a docs ni issues.
- **Decisiones del owner:** `LICENSE` (no existe), si `.claude/skills|rules` se publican (A-05/A-08), región de Neon (afecta al aviso de privacidad), protección de rama tras publicar (con el repo privado GitHub devuelve 403).
- **Publicar el repo (#20)** es irreversible: solo con confirmación explícita del owner en ese momento; el comando está en `docs/05-release/publish-checklist.md`.
- **Dependen de E03:** `pnpm eval:ask` es un placeholder (E03-US02-T02); 405/415 de `/api/ask` y CSP del AskPanel (#49); el escenario de PII con "My email is…" (#16 cerrada con esa parte anotada); `chat_*` ya pasan por `track()`.
- #66 y #19 siguen abiertas hasta el primer deploy real. Cambios en `cv.ts` siguen requiriendo OK del owner. Cambios locales de ai-swe-suite (templates y skills sec-shield, prod-triage, project-scaffold) esperan revisión del owner.

## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **Owner: configurar Vercel/Neon/secretos y la variable `DEPLOY_ENABLED`** — ver lista del punto 5; después `gh workflow run` o push a `main` para la primera ejecución real del job `deploy`. Cierra #19 y #66.
2. **Epic E03 (Ask my CV)** — Skill: `/task-decomposer` ya hecho; seguir con #35 (T01 contratos Zod) · Modelo: `[Opus]` · Archivo: `docs/04-specs/tasks/` (tareas de E03-US01). Desbloquea `eval:ask`, #18/#49 y el escenario de PII.
3. **Decidir y publicar el repo** — Revisar `docs/05-release/publish-checklist.md`, resolver LICENSE/skills/región Neon y confirmar la visibilidad (solo el owner). Cierra #20.

## 7. Snapshot Automático de Git
### Últimos Commits
- `3d8e64c chore(release): prepublish check, CI step and publish checklist (E05-US05) (#92)`
- `6e7ab76 feat(privacy): /privacy notice and footer sentence from domain constants (E05-US02) (#91)`
- `f720430 feat(analytics): cookieless, PII-free PostHog wired into track() (E05-US01) (#90)`
- `61264be ci: ordered gates, Lighthouse, history secret scan, metrics, evals and Vercel deploy (E05-US04-T01) (#89)`
- `80179cd feat(ci): BuildMetrics schema and write-build-metrics script (E05-US04-T02) (#88)`

### Archivos con Cambios Locales
- `?? docs/handoffs/HANDOFF-20261219-222109.md`