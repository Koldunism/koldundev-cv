# Plan de Tareas Atómicas — E-05 US-04: Pipeline de CI como compuerta y único camino a producción

- **Historia fuente:** `docs/04-specs/stories/e05-launch-analytics-privacy.md` §US-04 · Issue #19
- **Arquitectura fuente:** ADR-001, ADR-007, ADR-004 §2.6 (evals), `system-design.md` §3 (`BuildMetrics`), §5 (pasos manuales)
- **Requisito previo del owner:** `gh auth refresh -h github.com -s workflow` (sin ese permiso no se puede subir `.github/workflows/`).

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `.github/workflows/ci.yml` | Modificar (plantilla de la suite) | Compuertas, evals y deploy a Vercel |
| `lighthouserc.json` | Crear | Lighthouse CI: 4 categorías ≥ 0.95 sobre `pnpm start` |
| `vercel.json` | Crear | `git.deploymentEnabled.main: false` (sin deploy automático de producción) |
| `src/modules/build-insights/domain/build-metrics.schema.ts` | Crear | Zod `BuildMetrics` (system-design §3) |
| `scripts/ci/write-build-metrics.ts` | Crear | Lee los reportes del CI y escribe `build-metrics.json` validado |
| `scripts/ci/write-build-metrics.spec.ts` | Crear | Tests con reportes de ejemplo |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T02[T02 BuildMetrics + script] --> T01[T01 ci.yml completo]
```
T01 se puede empezar en cuanto exista el scaffold (E01-US01-T01); el paso de métricas se conecta al terminar T02.

## 3. Tareas Atómicas

### E05-US04-T01: Adaptar `ci.yml` a compuertas en orden, evals en `main` y deploy con la CLI de Vercel
- **Modelo:** `[Opus]` · **Skill:** `/qa-verifier` (compuertas) · después `/ship-release` adaptado a ADR-007 · **Depende de:** E01-US01-T01, E05-US04-T02
- **Archivos:** `ci.yml`, `lighthouserc.json`, `vercel.json`
- **Especificación:**
  - Disparadores: `pull_request` y `push` a `main`, y `workflow_dispatch`. `permissions: contents: read`. Node 22, pnpm 10, `actions/checkout` con `fetch-depth: 0`.
  - Job `quality`, en orden: `pnpm typecheck` → `pnpm lint` → `pnpm test --coverage` (con `services: postgres` para los tests `*.int.spec.ts`; `LLM_GATEWAY=fake`) → `pnpm build` → `pnpm test:e2e` → Lighthouse CI → escaneo de secretos del historial completo (gitleaks, acción oficial, sin licencia para repos personales; si `/sec-shield` prefiere Trivy, usar Trivy) → `write-build-metrics` → subir `build-metrics.json` como artefacto.
  - Job `evals` (solo `push` a `main` y `workflow_dispatch`, `needs: quality`): `pnpm eval:ask` con el secreto `ANTHROPIC_API_KEY`. (El set de Job Fit se añade en E-04.)
  - Job `deploy` (solo `push` a `main`, `needs: [quality, evals]`, `environment: production`, `concurrency: { group: production, cancel-in-progress: true }`): `pnpm db:migrate` con `DIRECT_URL` → `vercel pull --environment=production` → `vercel build --prod` (con `build-metrics.json` descargado) → `vercel deploy --prebuilt --prod`. Secretos: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `DIRECT_URL`.
  - Job `deploy`, además: exportar `REQUIRE_LAUNCH_TAG=true` en el paso `vercel build --prod` (la guarda de `getBuildHours` hace fallar el build si falta el tag `launch` o el clon es superficial; previews y local siguen usando HEAD) y documentar la creación del tag (`git tag launch <sha> && git push origin launch`) como paso de release. Origen: issue #66.
  - Eliminar de la plantilla lo que no aplica (Better Auth, Cloudflare, Mailpit).
  - Tiempo objetivo < 10 min.
- **Tests obligatorios:**
  - [ ] `actionlint` sin errores (vía `docker run rhysd/actionlint` o binario local)
  - [ ] PR de prueba: corre `quality` y **no** `evals` ni `deploy`
  - [ ] PR con un test roto a propósito: falla en `quality` (se revierte antes de merge)
  - [ ] Tras merge a `main`: `deploy` en verde y la URL de producción sirve el commit (`x-vercel-id` + `commitSha` de `build-metrics.json`)
- **Verificación (PowerShell):** `docker run --rm -v "${PWD}:/repo" -w /repo rhysd/actionlint:latest; if ($?) { gh pr checks --watch }`
- **Pasos manuales del owner (bloquean el deploy, no el resto):** proyecto en Vercel con deploy de Git desactivado para producción; proyecto en Neon; secretos en GitHub (`VERCEL_*`, `ANTHROPIC_API_KEY`, `DIRECT_URL`) y en Vercel (`ANTHROPIC_API_KEY`, `DATABASE_URL`, `RATE_LIMIT_SECRET`, `DAILY_LLM_CALL_CAP`, `SITE_URL`, `NEXT_PUBLIC_POSTHOG_*`); tope de gasto en la consola de Anthropic.

### E05-US04-T02: Generar `build-metrics.json` validado a partir de los reportes del CI
- **Modelo:** `[Sonnet]` · **Skill:** `/api-builder` · **Depende de:** E01-US01-T01
- **Archivos:** `build-metrics.schema.ts`, `write-build-metrics.ts`, `write-build-metrics.spec.ts`
- **Especificación:** entradas por argumentos: `--vitest <json>` (reporter JSON), `--coverage <coverage-summary.json>`, `--lighthouse <dir de lhci>`, `--secrets <reporte>`. Salida `build-metrics.json` = `BuildMetricsSchema.parse({ generatedAt, commitSha: GITHUB_SHA, commitCount: git rev-list --count HEAD, tests, coveragePct, lighthouse, secretsScan })`. Si falta un reporte, termina con exit 1 y dice cuál (nunca inventa valores). E-02 US-02 consume el archivo.
- **Tests obligatorios:**
  - [ ] Reportes de ejemplo → JSON válido con los números esperados
  - [ ] Falta el reporte de Lighthouse → exit 1 con mensaje que lo nombra
  - [ ] Puntuaciones de Lighthouse 0–1 convertidas a 0–100 enteros
- **Verificación (PowerShell):** `pnpm vitest run scripts/ci; if ($?) { pnpm typecheck }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | Vercel despliega producción por su integración Git saltándose el CI | `vercel.json` + paso manual verificado; un push sin CI verde no cambia producción |
| 2 | Evals con el modelo real en PR (coste y exposición del secreto a forks) | Condición `if` del job `evals`; PR de prueba |
| 3 | Clon superficial: horas y `commitCount` falsos | `fetch-depth: 0` + E01-US02-T04 devuelve `null` si es superficial |
| 4 | Métricas inventadas cuando falta un reporte | T02: exit 1 |
| 5 | Migración no compatible hacia atrás rompe producción durante el deploy | `/db-modeler` exige migraciones aditivas; `db:migrate` antes de `vercel deploy` |
