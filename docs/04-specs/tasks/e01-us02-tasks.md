# Plan de Tareas Atómicas — E-01 US-02: Vista "30-second view" (por defecto)

- **Historia fuente:** `docs/04-specs/stories/e01-cv-core.md` §US-02 · Issue #3
- **Arquitectura fuente:** `system-design.md` §2 (`profile`, `build-insights`), `DESIGN.md` (tokens, DocMeta, ImpactStats), A-01, A-02

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/app/globals.css` | Crear | Tokens de DESIGN.md como variables CSS + `@theme` de Tailwind v4 |
| `src/app/fonts.ts` | Crear | Newsreader + IBM Plex Mono con `next/font/google` (autoalojadas en build) y fallback ajustado |
| `src/modules/profile/application/cv-view.ts` | Crear | `CvView` DTO, `toCvView(cv, buildHours)`, `parseViewParam` |
| `src/modules/profile/application/cv-view.spec.ts` | Crear | Tests de selectores |
| `src/modules/build-insights/infrastructure/git-build-hours.ts` | Crear | `getBuildHours()` desde git en build |
| `src/modules/build-insights/domain/build-hours.ts` | Crear | `formatBuildStat(hours)` puro |
| `src/modules/build-insights/domain/build-hours.spec.ts` | Crear | Tests del formateo |
| `src/app/(cv)/_components/doc-meta.tsx` | Crear | DocMeta (`DOC JGP-CV · rev YYYY.MM`, zona, disponibilidad) |
| `src/app/(cv)/_components/summary-view.tsx` | Crear | h1, rol, resumen, ImpactStats, highlights `[n]`, stack, CTAs |
| `src/app/(cv)/_components/impact-stats.tsx` | Crear | Cuadrícula 4 → 2×2 en 375 px |
| `src/app/(cv)/_components/primary-ctas.tsx` | Crear | CTAs + `<noscript>` con el texto exacto |
| `src/app/(cv)/page.tsx` | Crear (mueve `src/app/page.tsx`) | Composición de la página, Server Component |
| `tests/e2e/summary-view.spec.ts` | Crear | E2E de la historia |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 Tokens y fuentes] --> T03[T03 Summary UI]
  T02[T02 CvView y parseViewParam] --> T03
  T04[T04 Build hours] --> T03
```
Todas dependen de E01-US01-T03.

## 3. Tareas Atómicas

### E01-US02-T01: Implementar los tokens de DESIGN.md y las fuentes autoalojadas
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E01-US01-T01
- **Archivos:** `globals.css`, `fonts.ts`, `src/app/layout.tsx` (modificar)
- **Especificación:** nombres de token idénticos a DESIGN.md (`--bg-canvas`, `--text-primary`, `--text-muted`, `--accent-primary`, `--border-default`, `--border-strong`, …) y escala de espaciado 4 px. `next/font` descarga en build: cero peticiones a `fonts.googleapis.com`/`fonts.gstatic.com` en runtime. `display: 'swap'` + `adjustFontFallback`.
- **Tests obligatorios:**
  - [ ] `tests/e2e/fonts.spec.ts`: ninguna petición de red a dominios de Google Fonts
  - [ ] Lighthouse local CLS < 0.05 (lo mide el CI de E05-US04)
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/fonts.spec.ts }`

### E01-US02-T02: Crear el DTO `CvView` y `parseViewParam`
- **Modelo:** `[Sonnet]` · **Skill:** `/api-builder` · **Depende de:** E01-US01-T03
- **Archivos:** `cv-view.ts`, `cv-view.spec.ts`
- **Especificación:**
  - `type ViewMode = 'summary' | 'deep'`; `parseViewParam(v: string | string[] | undefined): ViewMode` (cualquier otro valor → `'summary'`).
  - `toCvView(cv: CvContent, build: BuildStat | null): CvView`: DTO serializable (sin funciones ni el objeto `contact.email` literal: el email va como `emailParts: { user, domain }` para A-03). `CvView` es lo único que cruza a Client Components (anti fuga RSC).
  - Highlights numerados `[1]..[3]` con `href: '#'+sectionId`.
- **Tests obligatorios:**
  - [ ] `parseViewParam('foo')`, `undefined`, `['deep','x']` → valores esperados
  - [ ] `toCvView` no contiene el email literal (`JSON.stringify` no incluye `@`)
  - [ ] Highlights con `href` válido a ids existentes
- **Verificación (PowerShell):** `pnpm vitest run src/modules/profile/application; if ($?) { pnpm typecheck }`

### E01-US02-T03: Construir la vista summary y su composición en la página
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E01-US02-T01, E01-US02-T02, E01-US02-T04
- **Archivos:** los 5 de `_components` + `page.tsx` + `tests/e2e/summary-view.spec.ts`
- **Especificación:** orden exacto del escenario 1. Página estática (`export const dynamic = 'error'` para impedir dinamismo accidental; `searchParams` no se lee en el servidor, la vista inicial `summary` y el ajuste de `?view` lo hace el ViewToggle en cliente). Un único `h1`. CTAs "Ask this document" y "Check fit with your role" solo se montan en cliente; `<noscript>` muestra "Interactive features need JavaScript. The full CV is below." Contenido completo (ambas vistas) en el HTML.
- **Tests obligatorios (E2E):**
  - [ ] Orden de bloques del escenario 1 (1280 px)
  - [ ] `/?view=foo` → muestra la vista summary (la normalización de la URL a `/` se prueba en E01-US03-T02, que implementa el ViewToggle)
  - [ ] Con `javaScriptEnabled: false`: contenido legible, texto de `<noscript>` visible, CTAs interactivos ausentes
  - [ ] HTML sin teléfono (`PHONE_PATTERN`) ni "Resume 2026"
  - [ ] 375 px: ImpactStats en 2×2 y cifras ≥ 48 px de `font-size`
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/summary-view.spec.ts }`

### E01-US02-T04: Calcular "Built in Nh" desde git en build
- **Modelo:** `[Sonnet]` · **Skill:** `/api-builder` · **Depende de:** E01-US01-T01
- **Archivos:** `git-build-hours.ts`, `build-hours.ts`, `build-hours.spec.ts`
- **Especificación:**
  - `getBuildHours(): number | null`: `git log --reverse --format=%ct` (primer commit) y el tag `launch` (`refs/tags/launch`), o `HEAD` mientras el tag no exista; horas redondeadas. `null` si git no está disponible o el clon es superficial (`git rev-parse --is-shallow-repository` = `true`).
  - `formatBuildStat(hours: number | null): { figure: string; caption: string } | null`: `≤ 72` → `{ figure: '<N>h', caption: 'Built in <N>h, AI-first' }`; `> 72` → días reales `{ figure: '<D>d', caption: 'Built in <D> days, AI-first' }` con `D = round(horas / 24)`, hasta 999; `null`, o más de 999 días, → `null` y ImpactStats muestra solo las 3 cifras estáticas sin hueco.
- **Tests obligatorios:**
  - [ ] 48 → "48h"; 72 → "72h"; 73 → "3d"; 200 → "8d"; `null` → `null`; más de 999 días → `null`
  - [ ] `figure` siempre ≤ 4 caracteres (límite del schema)
- **Verificación (PowerShell):** `pnpm vitest run src/modules/build-insights; if ($?) { pnpm typecheck }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | La página se vuelve dinámica (lectura de `searchParams` en servidor) y pierde el SSG | `dynamic = 'error'` hace fallar el build; T03 |
| 2 | Fuga de props RSC: `CvContent` completo o el email literal pasan a un Client Component | Test de `toCvView` sin `@`; revisión `/code-auditor` |
| 3 | Fuentes desde el CDN de Google (RGPD y CSP) | `fonts.spec.ts` |
| 4 | CLS por fuentes o CTAs montados tarde | Marcadores invisibles con el mismo tamaño (`.js-placeholder`) y etiqueta "Email" de igual ancho antes de hidratar + Lighthouse CLS en CI |
| 5 | La cifra de horas sale de un clon superficial (horas falsas) | `null` con clon superficial; `fetch-depth: 0` en E05-US04-T01 (el job E2E ya lo usa). El deploy debe exigir además que exista el tag `launch` |
