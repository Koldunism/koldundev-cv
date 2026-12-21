# Plan de Tareas Atómicas — E-02: How this was built (US-01 y US-02)

- **Historia fuente:** `docs/04-specs/stories/e02-how-this-was-built.md` · Issues #8 (US-01) y #9 (US-02)
- **Estado:** T01–T08 implementadas el 2026-12-21 en `feat/e02-how-this-was-built` (auditoría `/code-auditor`: aprobado con observaciones, todas corregidas).
- **Arquitectura fuente:** ADR-007 (pipeline de métricas), ADR-006 (eventos), `system-design.md` (módulo `build-insights`)
- **Diseño:** Penpot, archivo "CV Web", página "E02 · How this was built". **Aprobado por el owner el 2026-12-21.** Tableros: Desktop 00 success / 01 empty / 02 stale / 03 summary stat, Tablet 00, Mobile 00 / 01 / 02.

## Decisiones del owner que cambian la historia (2026-12-21)
- **Página propia `/how-this-was-built`**, sin el panel de Ask: Ask solo contesta sobre el CV, y no debe convivir con una página de la que no puede hablar.
- **Días de trabajo "Day N", nunca días de la semana.** Las horas de cada día van del primer al último commit de ese día (zona `Europe/Madrid`). Los días sin commits no cuentan. Cada día se muestra en horas enteras redondeadas y el total es la suma de esas horas enteras, para que la página siempre sume (decisión del owner del 2026-12-21, tras ver "13h + 8h = 20h" en producción).
- **La medición se congela en el tag `v1`**, que se crea en el merge que cierra E02. Hasta que exista, la medición llega a `HEAD`. El build de producción exige el tag (antes exigía `launch`).
- **Cifra de ImpactStats:** "{N}h", con "Built in {N}h over {D} working days, AI-first" enlazando a la página.
- **La lista blanca suma `docs/05-release/*.md`.** La fase 07 enlaza `publish-checklist.md`, y la fase 06 enlaza las métricas de CI de la misma página (`#ci-metrics`).
- **`build_artifact_opened` amplía su enum** para cubrir todos los documentos enlazados (ADR-006 y PRD se actualizan primero).

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/modules/build-insights/domain/working-days.ts` (+ `.spec.ts`) | Crear | Agrupar commits por día local y calcular horas por día y en total |
| `src/modules/build-insights/domain/build-hours.ts` (+ `.spec.ts`) | Modificar | `formatBuildStat(summary)`: cifra y leyenda a partir de los días de trabajo |
| `src/modules/build-insights/domain/build-phases.ts` (+ `.spec.ts`) | Crear | Catálogo de las 7 fases, lista blanca de documentos (máximo 3 por fase) |
| `src/modules/build-insights/application/build-timeline.ts` (+ `.spec.ts`) | Crear | Filas del timeline a partir de puertos de git y del sistema de archivos |
| `src/modules/build-insights/infrastructure/git-history.ts` (+ `.spec.ts`) | Crear (reemplaza `git-build-hours.ts`) | Tiempos de commit hasta `v1`, primer commit de cada ruta y puertos de archivos |
| `src/modules/build-insights/infrastructure/read-build-metrics.ts` (+ `.spec.ts`) | Crear | Leer y validar `build-metrics.json`: ok, desactualizado o ausente |
| `src/modules/build-insights/application/build-insights-view.ts` (+ `.spec.ts`) | Crear | DTO de la página: días, timeline y métricas |
| `src/app/how-this-was-built/page.tsx` (+ `page.spec.ts`) | Crear | Página estática |
| `src/app/how-this-was-built/_components/*.tsx` | Crear | `WorkingDays`, `BuildTimeline`, `CiMetrics` y `ArtifactLink` (cliente: solo el evento) |
| `src/modules/profile/application/cv-view.ts`, `src/app/(cv)/_components/impact-stats.tsx`, `doc-footer.tsx`, `src/app/(cv)/page.tsx` | Modificar | `href` en la cifra del build, enlace en el pie, nuevos lectores |
| `src/shared/analytics/events.ts`, ADR-006, PRD §5 | Modificar | Enum de `artifact` |
| `.github/workflows/ci.yml` | Modificar | `REQUIRE_FREEZE_TAG` en lugar de `REQUIRE_LAUNCH_TAG` |
| `tests/e2e/how-this-was-built.spec.ts` | Crear | Página real en 375 y 1440, sin Ask, enlaces y vuelta al CV |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 Working days + stat] --> T03[T03 Timeline]
  T02[T02 Git history] --> T03
  T04[T04 Build metrics reader] --> T05[T05 View DTO]
  T03 --> T05
  T05 --> T06[T06 Page /how-this-was-built]
  T01 --> T07[T07 Entry points + events]
  T06 --> T08[T08 E2E + docs + tag v1]
  T07 --> T08
```

## 3. Tareas Atómicas

### E02-T01: Calcular los días de trabajo y la cifra del build
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** Ninguna
- **Archivos:** `working-days.ts`, `working-days.spec.ts`, `build-hours.ts`, `build-hours.spec.ts`
- **Especificación:**
  - `workingDays(commitTimes: readonly number[], timeZone: string): WorkingDays`, con `WorkingDays = { days: { n: number; date: string; hours: number; commits: number }[]; totalHours: number; totalCommits: number }`.
  - `date` es `YYYY-MM-DD` en la zona dada, y `n` empieza en 1 en orden cronológico. La duración de cada día es el último menos el primer commit de ese día. `hours` sale de redondear la duración del día y `totalHours` es la suma de esos `hours`.
  - `formatBuildStat(days: WorkingDays | null)` devuelve `{ figure: "19h", caption: "Built in 19h over 2 working days, AI-first" }`, con "1 working day" en singular. Da `null` sin días o con más de 999 h. `hoursBetween` y la regla de 72 h desaparecen.
- **Tests obligatorios:**
  - [ ] Commits del 19 y del 21 → 2 días con n 1 y 2; el 20 no aparece.
  - [ ] 23:30 y 00:30 en Madrid caen en dos fechas distintas, también con el cambio de hora.
  - [ ] Un día con un solo commit → 0 h.
  - [ ] Entrada vacía → `days: []`; `formatBuildStat(null)` → `null`.
  - [ ] Plural y singular en la leyenda; con más de 999 h → `null`.
- **Verificación:** `pnpm vitest run src/modules/build-insights/domain; if ($?) { pnpm typecheck }`

### E02-T02: Leer la historia de git hasta el tag `v1`
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** Ninguna
- **Archivos:** `git-history.ts`, `git-history.spec.ts`; borrar `git-build-hours.ts` y su spec; `ci.yml`
- **Especificación:**
  - `FREEZE_TAG = "v1"`. `readCommitTimes(git: GitRunner, { requireFreezeTag }): number[] | null` devuelve los `%ct` de `git log --format=%ct <ref>`, donde `<ref>` es `refs/tags/v1` si existe y `HEAD` si no.
  - Con un clon superficial o sin git: `null`. Si además se exige el tag (`requireFreezeTag`), un clon superficial o la falta del tag lanzan un error con el comando para crearlo.
  - `firstAdded(git, path): { sha7: string; time: number } | null` toma la entrada más antigua de `git log --diff-filter=A --format=%h|%ct -- <path>`.
  - `requiresFreezeTag(env)` lee `REQUIRE_FREEZE_TAG`. `ci.yml` pasa de `REQUIRE_LAUNCH_TAG` a esa variable.
- **Tests obligatorios:**
  - [ ] Tag presente → usa el tag; ausente → usa `HEAD`.
  - [ ] Superficial → `null`; superficial o sin tag con `requireFreezeTag` → lanza un error.
  - [ ] `firstAdded` de una ruta sin historia → `null`.
- **Verificación:** `pnpm vitest run src/modules/build-insights/infrastructure; if ($?) { pnpm typecheck }`

### E02-T03: Construir el timeline de las 7 fases
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** T01, T02
- **Archivos:** `build-phases.ts`, `build-phases.spec.ts`, `build-timeline.ts`, `build-timeline.spec.ts`
- **Especificación:**
  - `PHASES`: 7 fases, cada una con `{ n: "01"…"07", name, skills: string[], docs: PhaseDoc[] }`, donde `PhaseDoc = { label, path, kind: "file" | "dir", artifact }`.
  - Mapa de fases:
    - 01 → `idea-brief.md`, `market-research.md`
    - 02 → `PRD.md`
    - 03 → `user-flows.md`, `DESIGN.md`, `explorations/visual-directions.html`
    - 04 → `system-design.md`, `adrs/`, `stories/`
    - 05 → `tasks/`
    - 06 → sin documentos; enlaza `#ci-metrics`
    - 07 → `05-release/publish-checklist.md`
  - `isLinkable(path)` aplica la lista blanca de la historia más `docs/05-release/*.md`, y rechaza `source/`, `.env*` y `.claude/settings.local.json`. Un test valida que todo `PHASES` pasa la lista blanca y tiene como máximo 3 documentos por fase.
  - `buildTimeline(ports: { exists(path): boolean; countFiles(dir): number; firstAdded(path): { sha7; time } | null }, days: WorkingDays, timeZone): TimelineRow[]`.
  - Cada fila lleva `docs: { label; href; artifact }[]` (`href` = `https://github.com/Koldunism/koldundev-cv/blob/main/<path>`, o `/tree/main/` para carpetas), `notRun: boolean` y `meta: { day: number | null; date: string; sha7: string } | null`.
  - Una carpeta muestra "adrs/ · 7 ADRs" con su número real de archivos, y su `meta` es la del archivo más antiguo.
  - Un documento que no existe no se enlaza. Si a la fase no le queda ningún documento → `notRun: true`. Sin historia de git → `meta: null`, pero con enlace.
- **Tests obligatorios:**
  - [ ] Fase con todos sus documentos → enlaces y meta "Day 1".
  - [ ] Carpeta `tasks/` vacía → `notRun` y sin enlace.
  - [ ] Sin git → enlaces sin meta.
  - [ ] Documento agregado después de `v1` → `day: null` (solo la fecha).
- **Verificación:** `pnpm vitest run src/modules/build-insights; if ($?) { pnpm typecheck }`

### E02-T04: Leer `build-metrics.json` (ok, desactualizado o ausente)
- **Modelo:** `[Sonnet]` · **Skill:** `/api-builder` · **Depende de:** Ninguna
- **Archivos:** `read-build-metrics.ts`, `read-build-metrics.spec.ts`
- **Especificación:**
  - `readBuildMetrics(read: () => string | null, now: Date, warn = console.warn): BuildMetricsState`, con `BuildMetricsState = { status: "ok" | "stale"; metrics: BuildMetrics } | { status: "absent" }`.
  - Archivo inválido → `warn("build-metrics.json invalid: <primer path de Zod>")` y `absent`.
  - Más de 30 días desde `generatedAt` → `stale`.
  - El lector por defecto usa `readFileSync` de `build-metrics.json` en la raíz.
- **Tests obligatorios:**
  - [ ] JSON válido → `ok`; 31 días → `stale`.
  - [ ] Archivo ausente → `absent`.
  - [ ] `coveragePct: "abc"` → `absent` y advertencia con `coveragePct`.
- **Verificación:** `pnpm vitest run src/modules/build-insights/infrastructure/read-build-metrics.spec.ts`

### E02-T05: Armar el DTO de la página
- **Modelo:** `[Sonnet]` · **Skill:** `/api-builder` · **Depende de:** T03, T04
- **Archivos:** `build-insights-view.ts`, `build-insights-view.spec.ts`
- **Especificación:**
  - `toBuildInsightsView({ days, timeline, metrics })` devuelve solo datos de presentación: textos listos y enlaces.
  - En las métricas: cobertura con 1 decimal, `Generated YYYY-MM-DD HH:mm UTC from commit <sha7>`, `ciRunUrl` (de `build-metrics.json` si trae `ciRunUrl`; si no, el repo) y `lastUpdated` cuando el estado es `stale`.
  - El escaneo de secretos se muestra `✓ pass` o `✕ {n} findings`.
- **Tests obligatorios:**
  - [ ] Los tres estados de métricas.
  - [ ] Formato de cobertura y de fecha.
  - [ ] El DTO no lleva rutas absolutas ni nada del sistema de archivos local.
- **Verificación:** `pnpm vitest run src/modules/build-insights/application`

### E02-T06: Construir la página `/how-this-was-built` según Penpot
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** T05 · **Diseño:** Penpot "E02 · How this was built", aprobado el 2026-12-21
- **Archivos:** `src/app/how-this-was-built/page.tsx`, `page.spec.ts`, `_components/working-days.tsx`, `build-timeline.tsx`, `ci-metrics.tsx`, `artifact-link.tsx`
- **Especificación:**
  - `dynamic = "error"`, `metadata`, un único `<h1>` "How this was built" y **sin `AskDock`**. La estructura y los tokens son los del tablero Desktop 00.
  - Enlaces externos con `target="_blank" rel="noopener noreferrer"` y el texto "(opens in a new tab)" en `sr-only`.
  - `ArtifactLink` es la única hoja `"use client"`: llama a `track("build_artifact_opened", { artifact })`.
  - El aviso de métricas desactualizadas usa `TriangleAlert` de lucide con `text-status-warning`.
  - Las rutas largas usan `break-words`, sin desborde en 375 px.
- **Tests obligatorios (`page.spec.ts`, render estático):**
  - [ ] Un `h1`.
  - [ ] Las 7 fases en orden.
  - [ ] "Not run yet" sin `<a>`.
  - [ ] "Metrics appear after the first CI run." cuando faltan las métricas.
  - [ ] "⚠ Last updated" cuando están desactualizadas.
  - [ ] Ningún enlace a `source/` ni a `.env`.
- **Verificación:** `pnpm vitest run src/app/how-this-was-built; if ($?) { pnpm typecheck; pnpm lint }`

### E02-T07: Conectar los puntos de entrada y los eventos
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** T01
- **Archivos:** `cv-view.ts`, `impact-stats.tsx`, `doc-footer.tsx`, `src/app/(cv)/page.tsx`, `events.ts`, `ADR-006-analytics-and-privacy.md`, `PRD.md`
- **Especificación:**
  - `CvView.impactStats[i].href?: string`: la cifra del build lleva `/how-this-was-built` y su leyenda pasa a ser un enlace.
  - El pie suma el enlace "How this was built".
  - `page.tsx` usa `formatBuildStat(workingDays(readCommitTimes(...)))`.
  - El enum de `artifact` suma `ux`, `system_design`, `tasks`, `release` y `suite`.
- **Tests obligatorios:**
  - [ ] `cv-view.spec`: `href` solo en la cifra del build.
  - [ ] El render de ImpactStats enlaza la leyenda.
- **Verificación:** `pnpm vitest run src/modules/profile src/app; if ($?) { pnpm typecheck; pnpm lint }`

### E02-T08: E2E, sincronizar los documentos y crear el tag `v1`
- **Modelo:** `[Sonnet]` · **Skill:** `/qa-verifier` · **Depende de:** T06, T07
- **Archivos:** `tests/e2e/how-this-was-built.spec.ts`, la historia E02, `user-flows.md` §F4, `DESIGN.md`, A-02 en la historia E01 y `publish-checklist.md` si cambia el tag exigido
- **Especificación:**
  - En el E2E, a 375 y 1440: la página carga sin errores de consola, no hay región de Ask, cada enlace externo abre una pestaña nueva y "← Back to the document" vuelve a `/`. La cifra del resumen navega a la página. Sin `waitForTimeout`.
  - **Tras el merge:** `git tag v1 <merge-sha>; git push origin v1` antes de que llegue el job de deploy (si llega antes, re-ejecutar el deploy).
- **Verificación:** `pnpm test:e2e tests/e2e/how-this-was-built.spec.ts`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Modo de fallo | Test que lo atrapa |
| :--- | :--- | :--- |
| 1 | Fechas UTC en vez de `Europe/Madrid`: un commit de las 00:30 cae en el día anterior | T01: medianoche y cambio de hora |
| 2 | El deploy de producción falla porque `v1` todavía no existe | T02: lanza con `requireFreezeTag`; T08: crear el tag antes del job de deploy |
| 3 | Enlace roto a un documento borrado o a una carpeta vacía | T03: `notRun` sin enlace; T06: "Not run yet" sin `<a>` |
| 4 | `build-metrics.json` inválido rompe el build | T04: `absent` y una advertencia |
| 5 | El panel de Ask aparece en `/how-this-was-built` | T06: render sin `AskDock`; T08: E2E sin región de Ask |
