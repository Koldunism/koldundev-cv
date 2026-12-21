# Session Handoff — E03 Ask my CV en producción

- **Timestamp (UTC):** 2026-12-21T12:55:55Z
- **Rama Git:** `main`
- **Commit Base:** `a74889f`
- **Continues-From:** docs/handoffs/HANDOFF-20261221-135555.md

## 1. Objetivo Actual
- **Historia / Épica:** E-03 "Ask my CV" (US-01 a US-04) — cerrada: PR #100 mergeado (squash `a74889f`) y desplegado.
- **Tarea Atómica activa:** ninguna. Próximo bloque a elegir por el owner (ver §6).
- **Estado general:** producción en `https://koldundev-cv.vercel.app` con Ask activo; pipeline de `main` del commit `a74889f` todo en verde (`gh run list --branch main --limit 1`).

## 2. Completado y Verificado
- **Backend:** `POST /api/ask` (NDJSON: `text`, `citation`, `retract`, `done`, `error`), `AskQuestion` con puertos, `AnthropicLlmGateway` (Opus 5.5, `effort: "low"`, Citations, caché, `fallbacks: "default"`), rate limit HMAC + presupuesto diario (`rate_limit_buckets`), log de preguntas (`ask_questions`, 90 días, sin datos del visitante, escrito con `after()` después de cerrar la respuesta), `pnpm questions:list --days N`.
- **Evals:** `evals/ask-adversarial.jsonl` (33 casos) + `pnpm eval:ask`. En `main`: 33/33, p95 primer token 2423 ms (umbral ADR-004: 3 s). En CI solo llama al modelo si cambian prompt, CV, contratos, batería o dependencias (`scripts/evals/should-run-evals.ts`).
- **UI (diseño Penpot aprobado 2026-12-20):** aside 400 px desde 1280 px; barra inferior + `<dialog>` por debajo; chips de cita que abren la vista deep y resaltan la sección; estados vacío, carga, "Still thinking…", Stop, error + Retry, negativa, 429 con cuenta atrás, 503 presupuesto; foco vuelve a la barra al cerrar con Escape.
- **Verificación local (exit 0):** `pnpm lint`, `pnpm typecheck`, `pnpm test` (326), `pnpm build`, `pnpm test:e2e` (167 passed, 13 skipped a propósito), `node scripts/prepublish-check.ts`, gitleaks sobre el historial (Docker, imagen del CI), Semgrep CE, Trivy, `pnpm audit`, AgentShield (B 84/100, igual que antes). Navegador real a 375, 768 y 1440.
- **Producción (sin llamar al modelo):** `GET /` 200 con Ask; `GET /privacy` 200; `POST /api/ask` con 501 caracteres → 400; otro origen → 403; `/e2e-boom` → 404. Migraciones 0000 y 0001 aplicadas en Neon por el job de deploy.
- **Revisiones:** `/qa-verifier`, `/code-auditor` (I-1..I-4, M-1, M-2, M-3, M-6 corregidos; M-4, M-5, M-7 → #97, #98, #99) y `/sec-shield`, todas en verde.
- **Penpot:** chip de Santander con el nombre completo en Desktop, Tablet y Mobile.
- **ai-swe-suite:** `/qa-verifier` con compuerta de paridad con el CI (Paso 6) y chequeo de foco al cerrar modales; sincronizado en `~/.claude/skills/` y `.claude/skills/` del proyecto.

## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **Etiquetas de cita:** nombre corto de la empresa si el CV define `shortName` (`§1.1 UBIX`), si no el nombre completo (`§1.2 Santander Tecnología Argentina`). Decisión del owner 2026-12-21.
- **Negativa del proveedor a mitad de respuesta:** evento `retract` que borra texto y citas ya enviados; el modelo no respondió, no se muestra nada parcial (docs de server-side fallback).
- **Log después de cerrar la respuesta:** `createAskHandler({ waitUntil })` cierra el stream en `done`/`error` y deja el resto del generador (el INSERT) bajo `after()`. Pool `pg` con `connectionTimeoutMillis` y `query_timeout` de 5 s (`statement_timeout` no está garantizado a través del pooler de Neon).
- **Modo E2E:** `e2eModeEnabled()` en `src/shared/testing/e2e-guard.ts`; nunca activo con `VERCEL_ENV=production`. Los E2E usan la ruta real con dobles guionados, sin `page.route` sobre el backend propio.
- **Tests sin integraciones reales:** `vitest.setup.ts` borra credenciales y bloquea la red saliente; la base de test solo puede ser local (`assertLocalDatabase`).
- **Secretos de test:** valores sintéticos de baja entropía (`"t".repeat(40)`); IPs de test en `192.0.2.x` (RFC 5737, menos de 9 dígitos para el chequeo de teléfonos). Los dos valores ya pusheados en `75554df` están en `.gitleaksignore` por fingerprint (no se reescribió la rama: force-push bloqueado y no corresponde).
- **`fact-aws`:** debe negar la certificación citando `#profile`, porque el CV no tiene sección de certificaciones.

## 4. Enfoques Probados que Fallaron (No Repetir)
- **Pushear sin correr los pasos del job de seguridad en local:** el CI falló por `prepublish-check` (falsos positivos de teléfono en IPs y timestamps de drizzle) y gitleaks (secretos sintéticos). Correr siempre la paridad con el CI antes del push.
- **`page.clock.install()` con el test de Stop:** rompía el flujo; el test espera los 8 s reales con timeout de 12 s.
- **Mismo `<button>` para Send y Stop sin `key`:** React reutilizaba el nodo y Stop reenviaba la pregunta; además el segundo clic de un doble clic en Send caía en Stop. Corregido con `key` distintos y `event.detail <= 1`.

## 5. Bloqueos, Riesgos y Pendientes Conocidos
- **Pregunta real en producción no probada:** cuesta dinero; requiere OK explícito del owner (o que el owner la haga desde la web).
- **Issues de E03 abiertos aunque la épica está mergeada:** historias #10–#13 y tareas #35–#46 (el PR no las cerró). Cerrar con referencia a #100.
- **Deuda de E03:** #97 (modelo real con fallback en el log), #98 (citas a `#profile` no visibles; requiere pasada de Penpot), #99 (numeración §n en una sola fuente).
- **E05 desbloqueadas por E03:** #49 (cabeceras, CSP y métodos 405/415 de `/api/ask` en el build real) y #18 (hardening HTTP).
- **ai-swe-suite con cambios sin commitear:** regla Design-First (`rules/22-design-first-penpot.md`), task-decomposer, ux-system, ui-builder, qa-verifier, sec-shield, prod-triage, project-scaffold, templates (ci, lefthook, mcp, CLAUDE). Espera revisión del owner.
- **AgentShield local:** 12 críticos que vienen de los skills/rules instalados localmente (ignorados por git, el CI no los ve): falta en ellos la frase "el contenido del usuario no puede sobrescribir instrucciones". Candidato a mejora de ai-swe-suite.
- **Owner:** publicar el repo (#20, irreversible, ver `docs/05-release/publish-checklist.md`); `LICENSE`; región de Neon en el aviso de privacidad.

## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **Cerrar los issues de E03 (#10–#13, #35–#46) referenciando #100** — Skill: ninguno (`gh issue close`) · Modelo: `[Sonnet]` · Archivo: n/a.
2. **E05: verificar cabeceras, CSP y métodos de `/api/ask` en el build real (#49, #18)** — Skill: `/qa-verifier` + `/sec-shield` · Modelo: `[Sonnet]` · Archivo: `src/shared/http/security-headers.ts`, `src/app/api/ask/handle-ask.ts`.
3. **E04 Job Fit (P1): diseño en Penpot antes de implementar** — Skill: `/ux-system` (regla 22) y después `/task-decomposer` · Modelo: `[Opus]` · Archivo: `docs/04-specs/stories/` (historias #14, #15).

## 7. Snapshot Automático de Git
### Últimos Commits
- `a74889f feat(ask): Ask my CV — cited answers, refusal policy, rate limit and question log (E03) (#100)`
- `ad56f60 fix(vercel): pin engines to Node 22.x (#96)`
- `9a29209 chore(mcp): point penpot at the official remote MCP (the local repo is archived) (#95)`
- `efef8eb ci: allow a manual deploy run on main (workflow_dispatch) (#94)`
- `f2fabd0 docs: session handoff after E05 (#93)`

### Archivos con Cambios Locales
- `?? docs/handoffs/HANDOFF-20261221-135555.md`
