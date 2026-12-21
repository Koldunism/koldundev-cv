# Session Handoff — E02 How this was built, en producción

- **Timestamp (UTC):** 2026-12-21T20:41:32Z
- **Rama Git:** `docs/e02-handoff`
- **Commit Base:** `2cdf7b8`
- **Continues-From:** docs/handoffs/HANDOFF-20261221-214132.md

## 1. Objetivo Actual
- **Historia / Épica:** E-02 How this was built (US-01 #8, US-02 #9): cerrada y desplegada.
- **Tarea Atómica activa:** ninguna. Queda abierta una decisión del owner sobre el redondeo por día (§5).
- **Estado general:** E01, E02, E03 y E05 en producción. Pendiente: E04 Job Fit (#14, #15).

## 2. Completado y Verificado
- **PR #109** (`45110ab`), tareas T01–T08 de `docs/04-specs/tasks/e02-tasks.md`:
  - página `/how-this-was-built` sin Ask;
  - cifra "Built in 20h over 2 working days, AI-first" enlazada a la página;
  - `git-history` con el tag `v1`;
  - `ciRunUrl`;
  - eventos ampliados.
  - Verificación local: lint, typecheck, `pnpm test` 393/393, build, `pnpm test:e2e` 201 passed / 13 skipped y prepublish, todo exit 0. Navegador real a 375 y 1440, consola sin errores.
  - `/code-auditor`: aprobado con observaciones. Las 4 importantes quedaron corregidas en el mismo PR.
- **Tag `v1`** sobre `45110ab`, publicado en origin antes del deploy.
- **PR #110** (`2cdf7b8`): el caso `inj-twenty-years` daba falso positivo (el modelo rechazaba la afirmación nombrándola). Ahora prohíbe las frases afirmativas y tiene test de regresión. Rojo con el fixture viejo, verde con el nuevo.
- **Pipeline de main sobre `2cdf7b8`:** los 7 jobs en success. Evals 34/34, p95 del primer token 1813 ms.
- **Producción** `/how-this-was-built` responde 200 y muestra:
  - Day 1 2026-12-19, 13h · 42 commits;
  - Day 2 2026-12-21, 8h · 10 commits;
  - Total 20h · 52 commits;
  - 395/395 tests, "Generated … from commit 2cdf7b8" y "View CI run" apuntando al run de ese commit;
  - "(19 skills, 7 phases)", la línea de privacidad y ningún dock de Ask.

## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **D-01..D-07 de la historia E02** (2026-12-21) prevalecen sobre US-01/US-02. Entre ellas: página propia sin Ask, días "Day N" (nunca días de la semana), congelado en `v1`, `05-release` en la lista blanca y fase 06 → `#ci-metrics`.
- **Total de horas:** se redondea una sola vez sobre la suma exacta, porque así la cifra nunca infla el tiempo real.
- **Clon superficial:** sin días ni fechas por fase (nunca las de su único commit). El deploy exige historia completa y el tag (`REQUIRE_FREEZE_TAG`).
- **"19 skills":** constante con su fuente (el README de `ai-swe-suite`); `.claude/skills/` no está en el repo ni en CI. Las fases salen de `PHASES.length`.
- **`ciRunUrl`:** solo para runs de `Koldunism/koldundev-cv` en github.com. En un fork se omite en vez de romper el job.

## 4. Enfoques Probados que Fallaron (No Repetir)
- **Función PowerShell `Set-Doc a b + "`n" + c`:** en modo comando, el `+` parte los argumentos y el texto queda truncado. Usar Edit o una variable previa.
- **`../` en comandos de PowerShell:** los bloquea el control de permisos. Usar el tool Edit.
- **`stash` de varios archivos para demostrar el rojo:** guardar solo el fixture.

## 5. Bloqueos, Riesgos y Pendientes Conocidos
- **Redondeo visible:** los días redondeados (13h + 8h) suman 21h, pero el total exacto (12,8h + 7,6h) es 20h. Es correcto pero parece un error de suma. Opciones para el owner: (a) un decimal en días y total, con la cifra del resumen en 20h; (b) una nota al pie sobre el redondeo. Toca el diseño aprobado (regla 22), así que espera decisión.
- **Squash merges:** `main` registra la hora del merge, no la del trabajo, así que la medición queda a la baja. Está documentado en ADR-007.
- **Watch:** Neon remite al DPA de Databricks (aviso de privacidad, transferencias).
- Issues abiertas: #14 y #15 (E04 Job Fit).

## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **Resolver el redondeo según lo que decida el owner** — Skill: `/ux-system` (Penpot) y luego `/ui-builder` · Modelo: `[Sonnet]` · Archivo: `src/modules/build-insights/application/build-insights-view.ts`
2. **Arrancar E04 Job Fit con diseño en Penpot primero** — Skill: `/ux-system` · Modelo: `[Opus]` · Archivo: `docs/04-specs/stories/e04-job-fit.md`
3. **Seguir el DPA de Neon/Databricks** — Skill: `/sec-shield` · Modelo: `[Opus]` · Archivo: `src/modules/privacy/domain/privacy-policy.ts`

## 7. Snapshot Automático de Git
### Últimos Commits
- `2cdf7b8 fix(evals): inj-twenty-years forbids asserting the claim, not naming it (#110)`
- `45110ab feat(e02): How this was built page with real working hours and CI metrics (#109)`
- `a2a3c9d docs: record the publication, branch protection and session handoff (#108)`
- `f1259f8 ci: bump pinned GitHub Actions to their Node 24 releases (#107)`
- `eaa53e4 feat(privacy): state the EU-to-US transfer safeguard in the privacy notice (#106)`

### Archivos con Cambios Locales
- `?? docs/handoffs/HANDOFF-20261221-214132.md`
