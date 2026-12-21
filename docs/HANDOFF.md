# Session Handoff — Sesion en curso

- **Timestamp (UTC):** 2026-12-21T18:46:29Z
- **Rama Git:** `docs/published-repo`
- **Commit Base:** `f1259f8`
- **Continues-From:** docs/handoffs/HANDOFF-20261221-194629.md

## 1. Objetivo Actual
- **Historia / Épica:** pendientes previos a la próxima épica. Ya no queda ninguno abierto: el repo está publicado (#20).
- **Tarea Atómica activa:** este PR de documentación (checklist de publicación y handoff). Es el primero que entra con la protección de rama activa.
- **Estado general:** producción en `https://koldundev-cv.vercel.app` con `f1259f8`. El pipeline de `main` pasó entero: los 7 jobs, incluidos las evals y el deploy. El repo `Koldunism/koldundev-cv` es **público**.

## 2. Completado y Verificado
- **Aviso de privacidad (PR #106, `eaa53e4`):** `INTERNATIONAL_TRANSFERS` en `privacy-policy.ts` dice que Vercel, Neon y Anthropic procesan datos en EE. UU. bajo las cláusulas contractuales tipo de la UE de cada DPA. El test se escribió primero y se vio en rojo. Verificación: 341 unit, build OK y 10 E2E de privacidad. La frase ya se ve en `/privacy` en producción.
- **Actions con Node 24 (PR #107, `f1259f8`):**
  - Versiones nuevas, fijadas por SHA: checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2, download-artifact v8.0.2 y pnpm/action-setup v6.1.1.
  - Se revisaron los cambios incompatibles de cada versión mayor contra nuestro uso.
  - El run del PR no tuvo advertencias de Node 20, y `main` pasó entero, deploy incluido.
- **Publicación (#20):**
  - Antes de publicar se repitieron las compuertas: `source/` nunca estuvo en el historial; `prepublish:check` y gitleaks `detect` sobre todo el historial, sin hallazgos; ningún `.env` versionado.
  - `gh repo edit … --visibility public` y después HTTP 200 anónimo.
- **Protección de `main`:**
  - Exige los 5 checks de PR, atados a la app de GitHub Actions (id 15368), y la rama al día antes del merge.
  - Exige historial lineal, aplica también a admins, y bloquea los force push y el borrado de la rama.
  - Se verificó releyendo la configuración por la API.
- **Penpot #98:** se exportó la móvil 14 (Key figures): la leyenda se ve completa y están los highlights `[1]`–`[3]`. El diseño de #98 está completo.

## 3. Decisiones Técnicas Tomadas (y su "Por Qué")
- **Solo se afirman las cláusulas contractuales tipo, no la certificación DPF:** los tres DPA públicos las incluyen, y la certificación DPF no se pudo verificar en la lista oficial para los tres. El owner aprobó la frase el 2026-12-21.
- **5 checks requeridos, no 3:** el checklist original hablaba de 3, pero desde entonces el CI sumó Lighthouse y Build metrics. Las evals y el deploy corren solo en `main`, así que no pueden exigirse en un PR.
- **La protección aplica a admins:** todo cambio entra por PR, también los del owner.
- **`package.json` no se toca por cosas cosméticas:** está en las rutas que disparan las evals pagas en `main`.

## 4. Enfoques Probados que Fallaron (No Repetir)
- **Un apóstrofo recto en texto renderizado:** `renderToStaticMarkup` lo escapa como `&#x27;` y los `toContain` fallan. Usar `’`, como el resto de la página.
- **`git commit -F -` con un here-string en PowerShell 5.1:** escribir el mensaje a un archivo y usar `git commit -F <archivo>`.
- **Penpot MCP:** si hay varias sesiones, pasar `sessionId`. Se desconecta tras varias operaciones; se reconecta con MCP → Connect.

## 5. Bloqueos, Riesgos y Pendientes Conocidos
- **Neon ahora remite al DPA de Databricks:** hay que revisarlo si cambia, porque la frase del aviso depende de que siga trayendo las cláusulas tipo.
- **Residuo aceptado de #98:** "No certifications" aterriza en el header, donde no se ve.
- **E02 (#8, #9) y E04 (#14, #15):** sin tareas descompuestas. Son los únicos issues abiertos además de #20, que se cierra con este PR.

## 6. Siguientes Pasos Exactos (1 a 3 Acciones)
1. **Elegir la próxima épica.** Se recomienda E02 *How this was built*, porque el repo ya es público y sus enlaces a GitHub funcionan. Skill: `/ux-system` para maquetar en Penpot hasta que el owner apruebe · Modelo: `[Opus]` · Archivo: `docs/04-specs/stories/e02-how-this-was-built.md`.
2. **Descomponer la épica elegida en tareas atómicas** después de la aprobación del diseño. Skill: `/task-decomposer` · Modelo: `[Opus]` · Archivo: `docs/04-specs/tasks/`.
3. **Implementar.** Skill: `/ui-builder` o `/api-builder` · Modelo: según la etiqueta de cada tarea · Archivo: `src/`.

## 7. Snapshot Automático de Git
### Últimos Commits
- `f1259f8 ci: bump pinned GitHub Actions to their Node 24 releases (#107)`
- `eaa53e4 feat(privacy): state the EU-to-US transfer safeguard in the privacy notice (#106)`
- `b829e51 chore: MIT license, link the public ai-swe-suite, session handoff (#105)`
- `9192d75 feat(ask): profile citations land on the visible fact; Neon region in the privacy notice (#98) (#104)`
- `0cd0094 docs: session handoff after the post-E03 cleanup (#103)`

### Archivos con Cambios Locales
- ` M docs/05-release/publish-checklist.md`
- `?? docs/handoffs/HANDOFF-20261221-194629.md`
