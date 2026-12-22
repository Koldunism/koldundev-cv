# Plan de Tareas Atómicas — E-04: Job Fit (US-01 y US-02)

- **Historia fuente:** `docs/04-specs/stories/e04-job-fit.md` · Issues #14 (US-01) y #15 (US-02)
- **Estado:** T01–T10 implementadas el 2026-12-22 en `feat/e04-job-fit`.
- **Arquitectura fuente:** ADR-004 §3 (Structured Outputs, validación de evidencia), ADR-005 (límite de peticiones), ADR-006 (eventos), `system-design.md` §3 (contratos)
- **Diseño:** Penpot, archivo "CV Web", página "E04 · Job Fit". **Aprobación delegada por el owner el 2026-12-22** ("dale, avanza y no me pidas confirmaciones"), después de que eligiera el drawer como Ask. Tableros: Desktop 00 entry · 01 empty · 02 short · 03 result · 04 loading · 05 slow · 06 notjd · 07 error · 08 ratelimit · 09 budget · 10 over20 · 11 back-from-citation; Mobile 00 entry · 01 empty · 02 short · 03 result · 04 loading · 06 notjd · 07 error · 08 ratelimit · 09 budget · 11 back-from-citation; Tablet 00 entry · 03 result · 07 error.

## Decisiones del owner (2026-12-22)
- **Drawer como Ask:** 720px en escritorio y hoja a pantalla completa en tablet y móvil. Una cita cierra el drawer sin perder el resultado.
- **Set de evals:** el agente redacta 12 descripciones de puesto anonimizadas y el owner las revisa (`evals/job-fit-set.jsonl`).

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/shared/contracts/job-fit.ts` (+ spec) | Crear | Contrato Zod de petición, respuesta y error; mensajes de longitud |
| `src/modules/job-fit/domain/fit-assessment.ts` (+ spec) | Crear | Validación literal de la evidencia, degradación, deduplicado y tope de 20 |
| `src/modules/job-fit/domain/system-prompt.ts` (+ spec, snapshot) | Crear | Prompt versionado sin hechos del CV |
| `src/modules/job-fit/application/{ports,analyze-job-fit,citable-sections}.ts` (+ spec) | Crear | Caso de uso `AnalyzeJobFit`: límite, gateway, validación, log sin texto |
| `src/modules/job-fit/infrastructure/anthropic-job-fit-gateway.ts` (+ spec) | Crear | Messages API con `json_schema`, CV en caché, fallback por rechazo |
| `src/modules/job-fit/infrastructure/{e2e-doubles,container}.ts` | Crear | Dobles guionados (E2E=1) y cableado |
| `src/modules/rate-limit/infrastructure/rate-limit-secret.ts` | Crear (sale del contenedor de Ask) | Secreto del HMAC compartido |
| `src/app/api/job-fit/{route,handle-job-fit}.ts` (+ spec) | Crear | Origen, tipo, tamaño, Zod y mapeo de errores a HTTP |
| `src/app/(cv)/_lib/job-fit-{client,session,events}.ts` (+ specs) | Crear | Petición validada, reducer de estados, evento de apertura |
| `src/app/(cv)/_components/job-fit/job-fit-{drawer,result}.tsx` | Crear | Drawer, formulario, tabla/tarjetas y CTAs |
| `interactive-ctas.tsx`, `src/app/(cv)/page.tsx`, `_shared/email.ts`, `_shared/button-styles.ts`, `ask-events.ts`, `analytics/events.ts` | Modificar | Habilitar el CTA, montar el drawer, asunto del mailto, estilos compartidos, `entry_point: "job_fit"` |
| `evals/job-fit-set.jsonl`, `evals/lib/job-fit-case.schema.ts`, `scripts/evals/{run-job-fit-evals,job-fit-evals-cli}.ts` (+ spec) | Crear | Batería de Job Fit (`pnpm eval:job-fit`) |
| `.github/workflows/ci.yml`, `scripts/evals/should-run-evals.ts` | Modificar | Paso "Job Fit evals" con las mismas condiciones que Ask |
| `tests/e2e/job-fit.spec.ts` | Crear | Flujos de US-01 y US-02 en desktop y móvil |

## 2. Tareas
| ID | Título | Modelo · Skill | Depende de | Verificación |
| :--- | :--- | :--- | :--- | :--- |
| E04-T01 | Contrato `JobFitRequest/Response/Error` con resumen coherente | [Sonnet] · `/api-builder` | — | `pnpm vitest run src/shared/contracts/job-fit.spec.ts` |
| E04-T02 | `assessFit`: evidencia literal, degradación match→partial→gap, tope 20 | [Opus] · `/api-builder` | T01 | `pnpm vitest run src/modules/job-fit/domain` |
| E04-T03 | Prompt de sistema versionado y regla estricta de gap | [Opus] · `/api-builder` | — | idem T02 |
| E04-T04 | Caso de uso `AnalyzeJobFit` (límite `job_fit`, rechazo, log sin texto) | [Opus] · `/api-builder` | T02 | `pnpm vitest run src/modules/job-fit/application` |
| E04-T05 | Gateway de Anthropic con Structured Outputs y fallback | [Opus] · `/api-builder` | T03 | `pnpm vitest run src/modules/job-fit/infrastructure` |
| E04-T06 | Route Handler `/api/job-fit` y dobles E2E | [Opus] · `/api-builder` | T04, T05 | `pnpm vitest run src/app/api/job-fit` |
| E04-T07 | Batería de evals y paso de CI | [Opus] · `/qa-verifier` | T05 | `pnpm vitest run scripts/evals`; `pnpm eval:job-fit` (de pago, 12/12) |
| E04-T08 | Cliente, reducer y evento de apertura | [Sonnet] · `/ui-builder` | T01 | `pnpm vitest run "src/app/(cv)/_lib/job-fit"` |
| E04-T09 | Drawer, tabla/tarjetas, CTAs y telemetría (Penpot "E04 · Job Fit", delegada 2026-12-22) | [Sonnet] · `/ui-builder` | T06, T08 | `pnpm typecheck; pnpm lint` y navegador 375/1440 |
| E04-T10 | E2E de Job Fit | [Sonnet] · `/qa-verifier` | T09 | `pnpm exec playwright test tests/e2e/job-fit.spec.ts` |

## 3. Review Focus (5 modos de fallo)
1. **Evidencia inventada que llega al visitante:** `fit-assessment.spec.ts` (cita no literal → degradación) y E2E "maps each requirement…" (la cita "managed 20 engineers" no aparece).
2. **El texto de la oferta persistido o en telemetría:** `analyze-job-fit.spec.ts` (el log solo lleva contadores) y E2E (el payload de PostHog no contiene el texto).
3. **Inyección en la oferta que cambia el veredicto:** caso `injection-devops` de la batería y etiquetas `<job_description>` saneadas en `anthropic-job-fit-gateway.spec.ts`.
4. **Abuso de coste:** límite 3/h y presupuesto diario (`handle-job-fit.spec.ts`, E2E 429/503), cuerpo ≤ 32 KiB, `max_tokens` 4096 y plazo de 50 s.
5. **Respuesta tardía tras Cancel o estado incoherente:** `job-fit-session.spec.ts` (se descarta la respuesta tardía) y E2E "slow analysis".
