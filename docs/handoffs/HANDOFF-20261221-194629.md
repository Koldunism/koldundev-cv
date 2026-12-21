# Session Handoff — Sesion en curso

- **Timestamp (UTC):** 2026-12-21T17:13:46Z
- **Rama Git:** `chore/license-and-suite-link`
- **Commit Base:** `9192d75`
- **Continues-From:** docs/handoffs/HANDOFF-20261221-181346.md

## 1. Objetivo Actual
- **Bloque:** cierre de los pendientes previos a la próxima épica (pedido del owner 2026-12-21). Terminado salvo lo que es del owner (§5).
- **Tarea activa:** PR de licencia MIT y enlace a la suite (`chore/license-and-suite-link`).
- **Estado general:** producción en `https://koldundev-cv.vercel.app` con `9192d75`; pipeline de `main` en verde, evals con el modelo real incluidas.

## 2. Completado y Verificado
- **#98 (PR #104, `9192d75`):** las citas al perfil aterrizan donde el dato se ve.
  - `PAGE_ANCHORS` en `cv-sections.ts` define `profile` (header), `availability` (DocMeta) y `key-figures` (stats, solo en la vista de 30 segundos).
  - `toCitationDocuments` parte el documento de perfil en tres. `CvView.anchors` lleva `{ id, view }` y `ViewToggle` abre la vista que muestra el ancla (`modeForAnchor`).
  - El resaltado suma un halo de 8 px de `bg-subtle` (sombra y `outline-offset-8`, CLS 0).
  - Eval nueva: `fact-location` debe citar `availability`.
  - Verificación: 340 unit, 183 E2E y 13 skips, build OK. `/code-auditor` lo aprobó con observaciones. En `main`, evals y deploy OK; el smoke de producción encuentra las 3 anclas.
- **Región de Neon:** AWS us-east-1 (N. Virginia), declarada en el aviso de privacidad (`PROCESSORS`), en ADR-002 y en el checklist de publicación.
- **`ai-swe-suite` publicada:** [`Koldunism/ai-swe-suite`](https://github.com/Koldunism/ai-swe-suite), pública, MIT, rama `main`.
  - Historial reescrito con la identidad personal (noreply de GitHub): 12 commits, 0 referencias a la cuenta del trabajo.
  - Plantillas y guía apuntan al MCP remoto oficial de Penpot.
  - AgentShield de la suite con nota A: 0 críticos y 0 altos.
  - La carpeta local `C:\dev\ai-swe-suite` ya apunta solo al repo nuevo.
- **Este PR:** `LICENSE` MIT con el contenido del CV excluido, README, línea en `CLAUDE.md` sobre el origen de skills y reglas, comentario de `.gitignore`, decisión A-05 de E02 y checklist ítems 2 y 3 resueltos.

## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **Skills y reglas fuera de este repo:** la suite pública es la única fuente de verdad. Una copia por proyecto se desincroniza (ya pasó con la regla 22). Las restricciones propias del producto están en `AGENTS.md` y `CLAUDE.md`.
- **Historial de la suite reescrito en vez de empezar de cero:** conserva la evolución sin exponer el email del trabajo. El repo viejo de la cuenta del trabajo no se tocó.
- **`package.json` no se toca por cosas cosméticas (p. ej. el campo `license`):** está en las rutas que disparan las evals pagas en `main`.
- **Garantía de la transferencia UE → EE. UU.:** el owner aprobó el 2026-12-21 la frase `INTERNATIONAL_TRANSFERS` (cláusulas contractuales tipo de los DPA de Vercel, Neon y Anthropic). No se afirma la certificación DPF: no se verificó en la lista oficial para los tres.

## 4. Enfoques Probados que Fallaron (No Repetir)
- **`git commit -F -` con here-string en PowerShell 5.1:** el mensaje termina como pathspec. Escribir el mensaje a un archivo y usar `git commit -F <archivo>`.
- **`gitleaks dir` sobre el repo** reporta `.env.local` y `.next/` (ignorados). El gate real es `gitleaks detect` sobre el historial.
- **Penpot MCP se desconecta** tras varias operaciones (timeouts): reconectar con MCP → Connect. En los boards, `page-content` es flex: insertar con `insertChild(index)`.

## 5. Bloqueos, Riesgos y Pendientes Conocidos
- **Penpot #98:** la móvil 13 está revisada y la 14 (Key figures) completada (leyenda sin recortar, highlights `[1]`–`[3]`), pero falta exportarla para verificarla visualmente (página "E03 · Ask — Mobile 375"). Es registro de diseño: el código ya sigue el diseño aprobado.
- **#20, owner:** hacer la lectura final de `docs/` y ejecutar la publicación (irreversible, solo el owner). Después: protección de rama.
- **Residuo conocido (#98):** "No certifications" sigue en el documento `profile` y aterriza en el header, donde no se ve. Aceptado.
- **E02 (#8, #9) y E04 (#14, #15):** sin tareas descompuestas.

## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **Terminar la pantalla móvil 14 de #98 en Penpot** (con MCP → Connect activo) — Skill: `/ux-system` · Modelo: `[Opus]` · Archivo: Penpot, página "E03 · Ask — Mobile 375".
2. **Próxima épica: E04 Job Fit o E02 How this was built** — Skill: `/ux-system` y luego `/task-decomposer` · Modelo: `[Opus]` · Archivo: `docs/04-specs/stories/`.
3. **Publicar `koldundev-cv` cuando el owner lo decida** — Skill: ninguno (owner) · Modelo: `[Sonnet]` para re-correr los gates · Archivo: `docs/05-release/publish-checklist.md`.

## 7. Snapshot Automático de Git
### Últimos Commits
- `9192d75 feat(ask): profile citations land on the visible fact; Neon region in the privacy notice (#98) (#104)`
- `0cd0094 docs: session handoff after the post-E03 cleanup (#103)`
- `0c9a986 fix(ask): log the answering model; refactor(profile): one source for section numbers (#97, #99) (#102)`
- `7136db1 test(security): verify headers, CSP and /api/ask method guards on the real build (E05-US03-T03) (#101)`
- `a74889f feat(ask): Ask my CV — cited answers, refusal policy, rate limit and question log (E03) (#100)`

### Archivos con Cambios Locales
- ` M .gitignore`
- ` M CLAUDE.md`
- ` M README.md`
- ` M docs/04-specs/stories/e02-how-this-was-built.md`
- ` M docs/05-release/publish-checklist.md`
- `?? LICENSE`
- `?? docs/handoffs/HANDOFF-20261221-181346.md`