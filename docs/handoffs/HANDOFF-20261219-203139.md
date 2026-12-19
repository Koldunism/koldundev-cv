# Session Handoff — Sesion en curso

- **Timestamp (UTC):** 2026-12-19T14:14:47Z
- **Rama Git:** `main`
- **Commit Base:** `6b3bcbe`
- **Continues-From:** docs/handoffs/HANDOFF-20261219-151447.md

## 1. Objetivo Actual
- **Historia / Épica:** E01 US-01 (#2) está cerrada. La siguiente es E01 US-02 (vista summary del CV), con las tareas #24 a #27.
- **Tarea Atómica activa:** ninguna. La próxima es E01-US02-T01 (#24): tokens de DESIGN.md y fuentes autoalojadas.
- **Estado general:** `main` está en `6b3bcbe` con el CI en verde en los 3 jobs. No hay PRs abiertas.

## 2. Completado y Verificado
- US-01 completa. Tareas mergeadas: #21 (PR #54), #22 (PR #57) y #23 (PR #58, con el contenido aprobado por el owner). Además se cerraron #55 (agente endurecido), #56 (sin caché de pnpm en el job Security) y #59 (PR #61: AgentShield 1.6.0 como devDependency exacta que se ejecuta con `pnpm exec`, y Semgrep `1.189.0` fijado por digest).
- `/qa-verifier` sobre US-01, todo en PASS: lint, typecheck, 21 tests unitarios, build, 2 tests e2e, y Chromium real a 375 y 1440 px sin errores de consola ni de red y sin email ni teléfono en el HTML.
- `/code-auditor` sobre `c698193..c9f37c2`: APROBADO CON OBSERVACIONES, sin hallazgos bloqueantes. El importante se resolvió en #59; los menores quedan en #60.
- `src/modules/profile/content/cv.ts` es la única fuente de los datos del CV. `loadCv()` se ejecuta al cargar el módulo de `src/app/page.tsx`: con contenido inválido, `pnpm build` falla (se probó duplicando un id). El snapshot del contenido está en `src/modules/profile/infrastructure/__snapshots__/`.
- ai-swe-suite, cambios locales SIN commitear, para revisión del owner: `templates/mcp.project.json`, `templates/project-CLAUDE.template.md`, `templates/ci/ci.yml` (sin caché en Security, AgentShield con `pnpm exec`, Semgrep por digest), `skills/05-implementation/project-scaffold/SKILL.md` (AgentShield como devDependency), `skills/06-quality-security/sec-shield/SKILL.md`, `skills/07-ops-continuity/prod-triage/SKILL.md` e `INSTALL_AND_SMOKE_TEST.md`.

## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- Contenido del CV aprobado por el owner. Slug de LinkedIn: `juan-gabriel-palermo`. UTN: de 2020-03 a 2023-12, no completada. UBIX: "New York, United States · Remote". Se aprobaron los añadidos inferidos (español nativo, grupo AI-first, Jest y NestJS). Se pueden quitar bullets genéricos, pero **nunca** una experiencia laboral entera. Cualquier cambio de contenido en `cv.ts` necesita la aprobación del owner antes del merge.
- Merges a `main` por squash con `--match-head-commit`. Cada issue va en su propia PR con `Closes #N`; el auditor lo señaló.
- El job Security instala dependencias después de Semgrep y Trivy, para que `node_modules` no entre en su análisis. Ese job no usa caché de pnpm.
- `.gitattributes` fuerza LF, porque `core.autocrlf=true` rompía Biome en Windows.

## 4. Enfoques Probados que Fallaron (No Repetir)
- `require.resolve("ecc-agentshield/package.json")` falla porque el paquete no exporta ese subpath. Para usar sus dependencias, ir a `node_modules/.pnpm/<pkg>@*`.
- `gh pr edit` falla por el error de GraphQL de Projects classic. Usar `gh api -X PATCH repos/Koldunism/koldundev-cv/pulls/<n> -F body=@archivo`.
- Playwright MCP no está cargado cuando la sesión arranca en `C:\dev`. La verificación en navegador se hace con el Chromium de Playwright por script, contra `pnpm start -p 3100`.

## 5. Bloqueos, Riesgos y Pendientes Conocidos
- #60 (menor): ampliar `PHONE_PATTERN`, que no detecta `600000000` ni `600.000.000`, actualizando antes la historia, y reforzar dos tests flojos de `cv-content.schema.spec.ts`.
- No hay test automatizado de que el build falle con contenido inválido; solo se probó a mano. Lo garantiza `loadCv()` a nivel de módulo de página.
- AgentShield deja altos y medios aceptados (ver la PR #54). En local da 10 críticos más por `.claude/rules/*`, que están en `.gitignore`; el CI no los ve.

## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **E01-US02-T01 (#24): tokens de DESIGN.md y fuentes autoalojadas** — Skill: `/ui-builder` · Modelo: según la etiqueta de la tarea en `docs/04-specs/tasks/e01-us02-tasks.md` · Fuente: `docs/02-ux/DESIGN.md`.
2. **#60: patrón de teléfono y tests del schema** — Skill: `/api-builder` · Modelo: `Opus` · Archivos: `docs/04-specs/stories/e01-cv-core.md` §US-01, `src/modules/profile/domain/cv-content.schema.ts` y su spec.
3. **Revisión del owner de los cambios de ai-swe-suite sin commitear** — Skill: ninguno · Modelo: `Sonnet` · Archivos listados en §2.

## 7. Snapshot Automático de Git
### Últimos Commits
- `6b3bcbe fix(ci): pin AgentShield and Semgrep versions (Closes #59) (#61)`
- `c9f37c2 feat(profile): real CV content and build-time validation (E01-US01-T03) (#58)`
- `e8cacbb feat(profile): CvContent Zod schema with stable section ids (E01-US01-T02) (#57)`
- `4c044b6 fix(ci): drop pnpm cache from the security job (#56)`
- `e8b6a21 chore(scaffold): Next.js 16 skeleton with strict toolchain (E01-US01-T01) (#54)`

### Archivos con Cambios Locales
- `?? docs/HANDOFF.md`
- `?? docs/handoffs/`