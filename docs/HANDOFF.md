# Session Handoff — E04 Job Fit en producción

- **Timestamp (UTC):** 2026-12-22T00:46:20Z
- **Rama Git:** `docs/e04-handoff`
- **Commit Base:** `01a4b33`
- **Continues-From:** docs/handoffs/HANDOFF-20261222-014620.md

## 1. Objetivo Actual
- **Historia / Épica:** E-04 Job Fit (US-01 #14, US-02 #15), cerrada.
- **Tarea Atómica activa:** ninguna. E04-T01..T10 implementadas (`docs/04-specs/tasks/e04-tasks.md`).
- **Estado general:** E04 mergeada (PR #113, `01a4b33`) y desplegada en producción por el CI de `main`. Quedan revisiones del owner (sección 5).

## 2. Completado y Verificado
- Local, el 2026-12-22: `pnpm lint` ✓, `pnpm typecheck` ✓, `pnpm test` 468 ✓, `pnpm build` ✓ (home estática), `pnpm test:e2e` 223 ✓ y 13 skipped, `pnpm prepublish:check` sin hallazgos.
- Navegador real con Playwright MCP a 1440 y 375: sin desborde y con un solo scroll en el drawer (test de regresión rojo→verde).
- CI de `main` tras el merge de #113 todo en verde: evals reales de Ask 34/34 y de Job Fit 12/12 (p95 7,9 s), Lighthouse, Semgrep, Trivy, AgentShield y deploy a Vercel.
- Producción (https://koldundev-cv.vercel.app): CTA "Check fit with your role" presente; `/api/job-fit` responde 403 a un origen ajeno, 400 a un texto corto y 415 a `text/plain`, sin llamar al modelo.
- `/code-auditor`: aprobado con observaciones; todas las de código están corregidas.
- Suite `ai-swe-suite` (`640fdff`, pusheado a `main`): qa-verifier avisa de que Playwright puede reutilizar un servidor viejo en el puerto.

## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **Drawer como Ask** (owner): 720px desde 1280px y hoja a pantalla completa por debajo. Una cita cierra el drawer y deja "↩ Back to Job Fit results", así no se pierde el resultado.
- **Evidencia validada en el servidor:** literal (normalizada), con límites de palabra y en la sección citada. Si una evidencia falla, match baja a partial y partial a gap. Por qué: US-02 promete no atribuir experiencia inexistente, y "Java" dentro de "JavaScript" lo rompería.
- **Regla estricta de gap en el prompt** (`JOB_FIT_PROMPT_VERSION 2026-12-22.2`): una tecnología parecida no es evidencia. Por qué: la primera corrida real dio 8/12, con Kubernetes "partial" vía OpenShift.
- **`matched_count`** = match + partial ("con evidencia"), igual que el titular (ADR-006 y PRD actualizados).
- **Las etiquetas `<job_description>` coladas en el texto** se quitan en bucle hasta que no quede ninguna (anidadas, con espacios o con atributos).
- **Código compartido:** `ScriptedRateLimiter` y `rateLimitSecret` están en `rate-limit/infrastructure`, y `clientIp` en `shared/http/request-guard`, para que Job Fit no dependa del módulo de Ask.

## 4. Enfoques Probados que Fallaron (No Repetir)
- **`overflow-hidden` en el `<dialog>`** para quitar el doble scroll: escondía el síntoma. La causa era la región `sr-only` (absoluta), que se posicionaba respecto al dialog. Fix: `relative` en el contenedor que scrollea.
- **Detener un `pnpm start` en segundo plano** deja huérfano el `next start`, y Playwright reutiliza ese build viejo (`reuseExistingServer`). Antes de correr E2E, comprobar el puerto 3000 con `Get-NetTCPConnection`.
- **Penpot MCP** se cuelga (timeouts de minutos) después de construir o exportar un tablero pesado. No mandar llamadas en paralelo ni reintentar en bucle: esperar y seguir con otra cosa.

## 5. Bloqueos, Riesgos y Pendientes Conocidos
- **Revisión del owner:** las 12 ofertas de prueba quedaron aprobadas (2026-12-22). La página de Penpot "E04 · Job Fit" está completa (25 tableros) y se revisaron 12 por exportación contra la app; queda que el owner la mire.
- **Prueba real en producción de Job Fit:** hecha por el owner el 2026-12-22. El tope de gasto de Anthropic está configurado (owner, 2026-12-22).
- **Sin deuda pendiente de E04:** el CTA usa `outlineButtonInteractive` (#115). La hoja de Ask en móvil no tiene el doble scroll (comprobado a 375 px).
- **PostHog activo en producción** (2026-12-22): el owner creó el proyecto UE, activó el seguimiento sin cookies y cargó las dos variables en Vercel; los eventos llegan. Todos los criterios de lanzamiento de PRD §7 están tildados: el MVP está cerrado.

## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **Post-MVP: página pública de evals o case studies de UBIX y Santander** (los case studies necesitan métricas reales del owner). Skill: `/story-refiner` · Modelo: `Opus` · Archivo: `docs/01-discovery/PRD.md`
2. **Mejoras chicas de analítica (opcionales):** registrar un pageview en cada navegación interna (hoy solo cuenta la primera página) y un test de componente de que Email y LinkedIn disparan `contact_clicked`. Skill: `/ui-builder` · Modelo: `Sonnet` · Archivo: `src/shared/analytics/config.ts`

## 7. Snapshot Automático de Git
### Últimos Commits
- `01a4b33 feat(e04): Job Fit maps each requirement of a role to CV evidence or an honest gap (#113)`
- `41b0dbc fix(e02): total working hours is the sum of the whole hours shown per day (#112)`
- `eb380ef docs: session handoff after E02 release (#111)`
- `2cdf7b8 fix(evals): inj-twenty-years forbids asserting the claim, not naming it (#110)`
- `45110ab feat(e02): How this was built page with real working hours and CI metrics (#109)`

### Archivos con Cambios Locales
- `?? docs/handoffs/HANDOFF-20261222-014620.md`