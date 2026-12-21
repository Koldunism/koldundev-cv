# Session Handoff — Pendientes post-E03 cerrados; #98 y #20 esperan al owner

- **Timestamp (UTC):** 2026-12-21T15:00:00Z
- **Rama Git:** `main`
- **Commit Base:** `0c9a986`
- **Continues-From:** docs/handoffs/HANDOFF-20261221-135555.md

## 1. Objetivo Actual
- **Bloque:** limpiar todo lo pendiente antes de la próxima épica (pedido del owner 2026-12-21).
- **Tarea activa:** ninguna en código. Esperan decisión del owner: diseño de #98 en Penpot y las decisiones de publicación de #20 (ver §5).
- **Estado general:** producción en `https://koldundev-cv.vercel.app` con `0c9a986`; pipeline de `main` en verde, evals con el modelo real incluidas. El owner probó una pregunta real en producción y funciona.

## 2. Completado y Verificado
- **Issues de E03 cerrados:** historias #10–#13 y tareas #35–#46, con referencia a #100.
- **#49 y #18 (PR #101, `7136db1`):** `tests/e2e/security-headers.spec.ts` agrega cuatro casos contra el build real:
  - ninguna violación de CSP al abrir Ask y recibir una respuesta en streaming, en desktop y en mobile;
  - `GET /api/ask` devuelve 405;
  - un POST de otro origen devuelve 403;
  - un POST `text/plain` devuelve 415 con cuerpo fijo.

  En producción se verificaron a mano las 5 cabeceras, el 405 y el 415.
- **#97 y #99 (PR #102, `0c9a986`):**
  - **#97:** el gateway informa el modelo que respondió, desde `message_start` y desde el `to.model` de cada bloque `fallback`. `AskQuestion` guarda el último y `DrizzleQuestionLog` lo persiste, o usa `requestedModel` si no llegó ninguno.
  - **#99:** `cvSectionsOf(cv)` en `src/modules/profile/application/cv-sections.ts` es la única fuente del orden, `§n`, título y ancla de cada sección. La usan `deep-view.tsx`, a través de `CvView.sections`, `toCvView` y `toCitationDocuments`.
  - `/code-auditor` dio APROBADO. Su único hallazgo menor, el cast `as never` en el spec, quedó corregido.
- **Verificación:** `pnpm test` 334 en verde; typecheck y lint con exit 0; E2E con 167 en verde y 13 skips intencionales; `prepublish-check` y gitleaks sobre el historial completo, con la imagen fijada del CI, sin hallazgos. En `main`, el job de evals pasó y el deploy salió OK. El smoke de producción muestra los encabezados §1–§4 y 405 en `GET /api/ask`.
- **ai-swe-suite (commit local `1da1265` en `feat/claude-code-skills`, sin push):**
  - regla Design-First;
  - `/qa-verifier` con paridad con el CI;
  - sincronización con GitHub Projects;
  - `project-scaffold`;
  - plantillas;
  - una línea "Agent boundaries" en cada regla. Con ella AgentShield pasa de 12 críticos a 0 en el árbol local; también se copió a `.claude/rules/` del proyecto, que es local.
- **#20, gates automáticos re-ejecutados:** 106 commits sin fugas, `source/` nunca commiteado y `prepublish-check` sin hallazgos. El repo sigue `PRIVATE` y sin `LICENSE`.

## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **#97 y #99 en un solo PR:** los dos tocan rutas que disparan la batería paga en `main`; juntos corre una vez.
- **El modelo nunca sale al visitante:** es un dato interno del log, no un evento del stream.
- **Una línea "Agent boundaries" por regla, en inglés:** AgentShield evalúa cada archivo de prompt por separado con regex en inglés. Una línea cubre las 5 defensas (override, leakage, role, indirect injection, harmful output) con el mínimo costo de contexto.
- **No se hace push de `ai-swe-suite`:** lo publica el owner.

## 4. Enfoques Probados que Fallaron (No Repetir)
- **Penpot, layout:** `page-content` de las pantallas E03 es un board flex en columna. Hay que insertar con `insertChild(index)`. Un rectángulo suelto entra al flujo, así que el resaltado se aplica al propio bloque: borde de 2 px `#b4370c`, fondo `#f1f1ec` y padding de 16, como `ExperienceRow` en "10 citation".
- **Penpot, textos:** `growType: auto-height` no recalcula el alto desde el plugin. Hay que fijar el alto medido en el navegador.
- **Penpot, búsqueda de textos:** no buscar por subcadenas genéricas como "source"; el subtítulo del panel también la contiene.
- **Penpot MCP se desconecta** tras varias operaciones seguidas, por timeouts. Hay que reconectar con MCP → Connect en la pestaña de Penpot.

## 5. Bloqueos, Riesgos y Pendientes Conocidos
- **#98, esperando aprobación del owner (regla 22).** Propuesta: partir el documento `profile` en `profile` (header), `doc-meta` (disponibilidad y ciudad) e `impact` (stats estáticas). Cada chip resalta su bloque, y `impact` cambia a la vista Summary.
  - Desktop maquetado en Penpot: archivo "CV Web", página "E03 · Ask — Desktop 1440", fila y=4160, pantallas 11, 12 y 13.
  - Mobile maquetado en la página "E03 · Ask — Mobile 375", fila y=2856: la 12 y la 13 están creadas pero sin revisar visualmente porque Penpot se desconectó; falta la 14, Key figures.
- **#20, decisiones del owner:** `LICENSE`; si se publican `.claude/skills` y `.claude/rules`; la región de Neon en el aviso de privacidad; la lectura final de `docs/`. Publicar es irreversible y solo lo ejecuta el owner (`docs/05-release/publish-checklist.md`).
- **E02 (#8, #9):** sin tareas descompuestas. Es una épica nueva y empieza con diseño en Penpot.
- **AgentShield local:** quedan 5 hallazgos altos de diseño: MCPs remotos, Playwright y falta de deny list en `settings.local.json`.

## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **#98: terminar mobile (pantalla 14, Key figures), revisar 12 y 13, y presentar las 6 pantallas al owner** — Skill: `/ux-system` · Modelo: `[Opus]` · Archivo: Penpot "CV Web", páginas E03.
2. **#98, después de la aprobación: implementar** — Skill: `/api-builder` + `/ui-builder` · Modelo: `[Sonnet]` · Archivos: `src/modules/profile/application/to-citation-documents.ts`, `src/app/(cv)/_components/view-toggle.tsx`, `doc-meta.tsx`, `impact-stats.tsx`.
3. **Próxima épica: E04 Job Fit (#14, #15) o E02 (#8, #9)** — Skill: `/ux-system` y después `/task-decomposer` · Modelo: `[Opus]` · Archivo: `docs/04-specs/stories/`.

## 7. Snapshot Automático de Git
### Últimos Commits
- `0c9a986 fix(ask): log the answering model; refactor(profile): one source for section numbers (#97, #99) (#102)`
- `7136db1 test(security): verify headers, CSP and /api/ask method guards on the real build (E05-US03-T03) (#101)`
- `a74889f feat(ask): Ask my CV — cited answers, refusal policy, rate limit and question log (E03) (#100)`

### Archivos con Cambios Locales
- `M docs/HANDOFF.md`
