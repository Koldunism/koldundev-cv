# Plan de Tareas Atómicas — E-01 US-03: Vista "Deep dive" y toggle sincronizado con la URL

- **Historia fuente:** `docs/04-specs/stories/e01-cv-core.md` §US-03 · Issue #4
- **Arquitectura fuente:** `system-design.md` §2 (ruta `/?view=summary|deep`), `DESIGN.md` (ViewToggle, `bg-subtle`, foco 2 px)

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/app/(cv)/_components/deep-view.tsx` | Crear | Secciones `§1…§n` con `id` = `SectionId` (experiencia, formación, idiomas, skills) |
| `src/app/(cv)/_components/view-toggle.tsx` | Crear | Client Component: modo, `replaceState`, `aria-pressed`, ancla y resaltado |
| `src/app/(cv)/_lib/view-state.ts` | Crear | Lógica pura: `nextViewState`, `resolveInitialView(search, hash, ids)` |
| `src/app/(cv)/_lib/view-state.spec.ts` | Crear | Tests unitarios |
| `src/shared/analytics/events.ts` | Crear | Unión tipada `AnalyticsEvent` con los 7 eventos de ADR-006 |
| `src/shared/analytics/track.ts` | Crear | `track(event)`: no-op hasta que E-05 US-01 conecte PostHog |
| `src/app/(cv)/page.tsx` | Modificar | Montar DeepView + ViewToggle |
| `tests/e2e/deep-view.spec.ts` | Crear | E2E de la historia |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 DeepView estático] --> T02[T02 ViewToggle + track]
```
T01 depende de E01-US02-T02 (CvView) y E01-US02-T03 (página).

## 3. Tareas Atómicas

### E01-US03-T01: Renderizar la vista deep completa en el HTML estático
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E01-US02-T03
- **Archivos:** `deep-view.tsx`, `page.tsx` (modificar)
- **Especificación:** ambas vistas en el HTML; la inactiva con `hidden`. Headings sin saltos (`h2` por sección, `h3` por ítem). Cada ítem con `id` = su `SectionId` y `scroll-margin-top`. Bullets largos y "Santander Tecnología Argentina" sin desbordar en 375 px (`overflow-wrap: anywhere` solo en URLs). Secciones opcionales vacías (`certifications: []`) no renderizan encabezado.
- **Tests obligatorios (E2E):**
  - [ ] HTML de `/` contiene `id="exp-santander"` y todas las secciones `§`
  - [ ] 375 px: ningún elemento con `scrollWidth > clientWidth` en la vista deep
  - [ ] Sin encabezado de certificaciones si la lista está vacía
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/deep-view.spec.ts -g "static" }`

### E01-US03-T02: Implementar el ViewToggle con URL, ancla, teclado y telemetría
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E01-US03-T01
- **Archivos:** `view-toggle.tsx`, `view-state.ts`, `view-state.spec.ts`, `events.ts`, `track.ts`, `deep-view.spec.ts`
- **Especificación:**
  - `resolveInitialView(search: string, hash: string, ids: ReadonlySet<string>): { mode: ViewMode; scrollTo: string | null; normalizeUrl: boolean }`.
  - `nextViewState(current: ViewMode, clicked: ViewMode): { mode; emit: boolean }` (misma opción → `emit: false`).
  - Cambio: `history.replaceState` a `?view=deep` o a `/` (summary), sin recarga. `?view=foo` → `replaceState('/')`.
  - Ancla válida: scroll + clase de resaltado `bg-subtle` 2 s; con `prefers-reduced-motion: reduce`, sin transición. Ancla inexistente: sin scroll ni resaltado.
  - Botones `<button aria-pressed>`; foco `focus-visible` 2 px `accent-primary`.
  - `AnalyticsEvent` (los 7 de ADR-006 con sus propiedades exactas del PRD); `track(name, props)` tipado por `AnalyticsEvent` (firma única usada por todas las tareas): `track('view_mode_switched', { to_mode })` solo si `emit`.
- **Tests obligatorios:**
  - [ ] Unit: `resolveInitialView('?view=deep', '#exp-santander', ids)` → deep + scroll; `'#exp-no-existe'` → deep sin scroll; `'?view=foo'` → summary + `normalizeUrl`
  - [ ] Unit: `nextViewState('deep','deep').emit === false`
  - [ ] E2E: clic en "Deep dive" → URL `?view=deep`, `aria-pressed="true"`, sin navegación (mismo `performance.timeOrigin`)
  - [ ] E2E: `/?view=deep#exp-santander` resalta la sección y la clase desaparece a los 2 s
  - [ ] E2E: `/?view=foo` → URL `/`
  - [ ] E2E teclado: `Tab` + `Space` cambia de vista; anillo de foco visible
  - [ ] E2E: 5 clics alternos en < 300 ms → estado final igual al último clic
- **Verificación (PowerShell):** `pnpm vitest run "src/app/(cv)/_lib"; if ($?) { pnpm build }; if ($?) { pnpm playwright test tests/e2e/deep-view.spec.ts }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | Error de hidratación por leer `window.location` en el render | Lectura solo en `useEffect`; E2E sin errores de consola |
| 2 | `pushState` en vez de `replaceState` ensucia el historial | E2E: `history.length` no crece |
| 3 | Evento duplicado al pulsar la opción activa | Unit `nextViewState` |
| 4 | Ancla tapada por cabecera fija | `scroll-margin-top`; E2E comprueba que la sección queda visible |
| 5 | Desborde horizontal en 375 px | E2E de T01 |
