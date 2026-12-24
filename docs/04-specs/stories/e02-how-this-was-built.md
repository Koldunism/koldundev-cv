# Historias de Usuario — Épica E-02: How this was built

- **PRD de referencia:** `docs/01-discovery/PRD.md` (E-02) · UX: `user-flows.md` §F4 · Arquitectura: ADR-007, `system-design.md` (módulo `build-insights`)
- **Estado:** Implemented (decisiones A-0x confirmadas por el owner el 2026-12-19; cambios D-01..D-07 y diseño aprobados el 2026-12-21)
- **Diseño aprobado:** Penpot, archivo "CV Web", página "E02 · How this was built" (escritorio 1440, tablet 768, móvil 375; estados éxito, vacío, métricas desactualizadas y la cifra del resumen). Aprobado por el owner el 2026-12-21.

> **Regla común de autorización:** sección pública de solo lectura generada en build. Sin endpoints ni recursos por usuario (anti-IDOR no aplica). **Dato que nunca debe exponerse:** contenido de `source/`, secretos o rutas absolutas locales del owner.

---

## US-01: Línea de tiempo del proceso con enlace a cada documento
**Como** *hiring manager* técnico **quiero** recorrer las fases con las que se construyó el sitio y abrir cada documento **para** verificar que "AI-first" es un proceso de ingeniería real y no un eslogan.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** el repo contiene `docs/01-discovery/idea-brief.md` … `docs/03-architecture/system-design.md`
   - **When** se ejecuta el build
   - **Then** la sección `§ How this was built` muestra 7 fases (`01 Discovery`, `02 Product`, `03 UX`, `04 Architecture`, `05 Implementation`, `06 Quality & Security`, `07 Ops`). Cada fase incluye:
     - El nombre de la skill (ej. `/idea-forge`).
     - El enlace al documento en GitHub (`https://github.com/Koldunism/koldundev-cv/blob/main/<ruta>`), que se abre en una pestaña nueva.
     - La fecha y el hash corto (7 caracteres) del commit que creó el documento, obtenidos de `git log --diff-filter=A --format=%h|%cs -- <ruta>`.
2. **Caso de fallo (documento todavía inexistente):**
   - **Given** `docs/04-specs/tasks/` está vacío en el momento del build
   - **When** se genera la línea de tiempo
   - **Then** esa fila se muestra en `text-muted` con "Not run yet", **sin enlace** (nunca un enlace roto), y el build termina con exit code `0`
3. **Caso de fallo (git no disponible en el build):**
   - **Given** el build se ejecuta sin historial de git (clon superficial con `depth=1`)
   - **When** se genera la línea de tiempo
   - **Then** las filas muestran el enlace al documento sin fecha ni hash, y el build **no** falla. El pipeline de ADR-007 usa `fetch-depth: 0` para evitar este caso
4. **Enlace al proceso completo:**
   - **Given** la sección renderizada
   - **When** el visitante pulsa "Browse the full repository →"
   - **Then** se abre `https://github.com/Koldunism/koldundev-cv` en una pestaña nueva

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Pública. Las rutas que se muestran son siempre relativas al repo y se filtran: nunca `source/`, `.env*` ni `.claude/settings.local.json`.
2. **Validación y Límites:**
   - Lista blanca de documentos enlazables, declarada en código: `docs/01-discovery/*.md`, `docs/02-ux/*.md`, `docs/02-ux/explorations/*.html`, `docs/03-architecture/**/*.md`, `docs/04-specs/**/*.md`.
   - Máximo 3 documentos por fase.
   - Las rutas largas se ajustan en varias líneas sin desbordar en 375 px.
3. **Estados de UI:** Vacío: escenario 2 | Cargando: N/A (build) | Error: escenario 3 | Éxito: escenario 1.
4. **Concurrencia e Idempotencia:** N/A. Build determinista para un mismo commit.
5. **Datos y Borrado:** Si un documento se borra del repo, su fila pasa a "Not run yet" en el siguiente build.
6. **Telemetría PostHog:** `build_artifact_opened { artifact: "idea_brief" | "market_research" | "prd" | "adr" | "stories" | "repo" }` al pulsar un enlace.

---

## US-02: Métricas reales de calidad generadas por el CI
**Como** entrevistador técnico **quiero** ver tests, cobertura, Lighthouse y el resultado del escaneo de secretos del deploy actual **para** juzgar la calidad del trabajo con datos que no se pueden escribir a mano.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** el pipeline de GitHub Actions generó `build-metrics.json`, válido según el schema `BuildMetrics`
   - **When** se hace el build
   - **Then** la tabla muestra commits, tests `passed/total`, cobertura `%` (1 decimal), Lighthouse (4 categorías, 0–100), escaneo de secretos (`✓ pass` / `✕ {n} findings`) y "Generated {YYYY-MM-DD HH:mm UTC} from commit {sha7}", con un enlace al run de CI (`ci_run`)
2. **Caso de fallo (archivo ausente):**
   - **Given** un build sin `build-metrics.json` (ej. un preview de PR)
   - **When** se renderiza la sección
   - **Then** se muestra "Metrics appear after the first CI run." sin ningún número, y el build termina con exit code `0`
3. **Caso de fallo (archivo inválido):**
   - **Given** `build-metrics.json` con `coveragePct: "abc"`
   - **When** se hace el build
   - **Then** el build **no** falla, la sección muestra el estado vacío del escenario 2 y el log de build contiene `build-metrics.json invalid: coveragePct` (advertencia, no error)
4. **Caso de alerta (escaneo de secretos con hallazgos):**
   - **Given** `secretsScan.status = "fail"`
   - **When** se ejecuta el pipeline
   - **Then** el pipeline **se detiene antes del deploy** (compuerta de ADR-007): nunca se publica un build que muestre `✕ findings`

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Pública. El JSON solo contiene cifras agregadas: nunca nombres de archivos con secretos ni las líneas detectadas por el escaneo.
2. **Validación y Límites:**
   - Schema Zod `BuildMetrics`: `tests.passed ≤ tests.total`, enteros ≥ 0.
   - `coveragePct` entre 0 y 100.
   - Lighthouse: enteros entre 0 y 100.
   - `commitSha` con regex `^[0-9a-f]{40}$`.
   - `generatedAt` en ISO 8601.
3. **Estados de UI:** Vacío: escenario 2 | Cargando: N/A | Error: escenario 3 | Éxito: escenario 1. Las métricas con más de 30 días de antigüedad al visitar la página se marcan con "⚠ Last updated {date}" (`status-warning`).
4. **Concurrencia e Idempotencia:** Dos pipelines concurrentes: Vercel publica el último deploy completado. `concurrency: production` en GitHub Actions cancela el run anterior en curso.
5. **Datos y Borrado:** `build-metrics.json` es un artefacto efímero del pipeline (no versionado).
6. **Telemetría PostHog:** `build_artifact_opened { artifact: "ci_run" }` al pulsar el enlace del run.

---

## Decisiones confirmadas por el owner (2026-12-19)
| ID | Pregunta | Decisión (propuesta aceptada) |
| :--- | :--- | :--- |
| **A-05** | ¿La línea de tiempo menciona que las skills son **tuyas** (tu suite `ai-swe-suite`) y enlaza a ese repo? Hoy es privado | Mencionar "built with my own Claude Code skill suite (18 skills, 7 phases)" **sin enlace** mientras `ai-swe-suite` siga siendo privado; añadir el enlace solo si decides publicarlo. **Actualizado 2026-12-21:** la suite es pública ([`Koldunism/ai-swe-suite`](https://github.com/Koldunism/ai-swe-suite), MIT), así que la línea de tiempo la enlaza |

## Cambios aprobados por el owner (2026-12-21)
Prevalecen sobre el texto de US-01 y US-02 donde lo contradicen.

| ID | Cambio | Motivo |
| :--- | :--- | :--- |
| **D-01** | La sección es una **página propia**, `/how-this-was-built` ("Appendix A"), sin el panel Ask. Se llega desde la cifra de ImpactStats y desde el pie del documento. | Ask solo responde sobre el CV; mostrarlo junto al proceso de construcción contradiría lo que la página afirma. |
| **D-02** | La cifra "Built in" cuenta **horas de trabajo reales**: por cada día con commits, del primer al último commit (Europe/Madrid), hasta el tag **`v1`**. Cada día se muestra en horas enteras redondeadas; el total (y la cifra del resumen) es la suma de esas horas enteras, para que la página siempre sume. Copy: "Built in {N}h over {D} working days, AI-first". Los días se numeran (Day 1, Day 2), nunca con nombres de día de la semana. Reemplaza el cálculo de A-02 (primer commit → tag `launch`). | El proyecto se hizo en días no consecutivos; contar el tiempo calendario o renombrar días sería falso. |
| **D-03** | `docs/05-release/*.md` entra en la lista blanca: la fase 07 enlaza `publish-checklist.md`. | La fase Ops dejó su documento ahí. |
| **D-04** | La fase 06 no enlaza un documento: apunta a las métricas de CI de la misma página (`#ci-metrics`), con la meta "Every pull request". | Su evidencia son las compuertas de cada PR. |
| **D-05** | `build-metrics.json` añade `ciRunUrl` opcional (solo runs de este repo); sin él, "View CI run" apunta a la página de Actions. | El escenario 1 de US-02 pide enlazar el run. |
| **D-06** | `build_artifact_opened.artifact` suma `ux`, `system_design`, `tasks`, `release` y `suite` (ADR-006 y PRD actualizados). | Cada enlace de la página tiene su valor. |
| **D-07** | Fecha del documento: `git log --diff-filter=A --format=%h\|%ct` convertida a la fecha local (Europe/Madrid), con su "Day N" si cae en un día de trabajo hasta `v1`. | Misma zona horaria que la cifra, para que un documento no caiga en un día distinto del que cuentan las horas. |
