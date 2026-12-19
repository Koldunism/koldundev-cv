# Plan de Tareas Atómicas — E-01 US-01: Fuente de verdad única y validada del CV

- **Historia fuente:** `docs/04-specs/stories/e01-cv-core.md` §US-01 · Issue #2
- **Arquitectura fuente:** `docs/03-architecture/system-design.md` §2 (módulo `profile`), ADR-001

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `package.json`, `pnpm-lock.yaml`, `.nvmrc` | Crear | Scripts de AGENTS.md §2, `engines.node >=22`, `packageManager` pnpm 10 |
| `tsconfig.json` | Crear | `strict`, `noUncheckedIndexedAccess`, alias `@/*` → `src/*` |
| `biome.json` | Crear | Lint + formato (ignora `docs/`, `.next/`, `drizzle/`) |
| `vitest.config.ts` | Crear | Entorno `node`, `src/**/*.spec.ts`, `scripts/**/*.spec.ts`, coverage v8 |
| `playwright.config.ts` | Crear | `tests/e2e`, `webServer: pnpm build && pnpm start`, proyectos chromium 1280 px y 375 px |
| `next.config.ts` | Crear | Config mínima (E-05 US-03 añade cabeceras) |
| `src/app/layout.tsx`, `src/app/page.tsx` | Crear | Shell mínima (`<html lang="en">`) |
| `.env.example` | Crear | Las 7 variables de system-design §5, sin valores |
| `src/modules/profile/domain/cv-content.schema.ts` | Crear | Schema Zod `CvContent` + `SectionId` + reglas transversales |
| `src/modules/profile/domain/cv-content.schema.spec.ts` | Crear | Tests del schema |
| `src/modules/profile/content/cv.ts` | Crear | Contenido real del CV (único lugar con datos del CV) |
| `src/modules/profile/infrastructure/load-cv.ts` | Crear | `loadCv()`: parsea `cv.ts` con el schema; lanza en build si falla |
| `src/modules/profile/infrastructure/load-cv.spec.ts` | Crear | Snapshot determinista + "nunca exponer" |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 Scaffold toolchain] --> T02[T02 Schema CvContent] --> T03[T03 cv.ts + loadCv]
```

## 3. Tareas Atómicas

### E01-US01-T01: Crear el scaffold Next.js con toolchain estricto
- **Modelo:** `[Sonnet]`
- **Skill ejecutor:** `/project-scaffold` (creado en la suite por el hallazgo #21), y `/qa-verifier` antes del PR
- **Depende de:** Ninguna
- **Archivos:** los 9 primeros de la tabla, más `lefthook.yml` y `.github/workflows/ci.yml` solo si sus comandos no coinciden con los scripts (Paso 3 de `/project-scaffold`)
- **Especificación:**
  - Next.js (última estable, App Router, `src/`), React 19, TypeScript, Tailwind v4, Zod, Biome, Vitest, Playwright. Consultar versiones con Context7 antes de instalar.
  - Scripts exactos: `dev`, `build`, `start`, `typecheck` (`tsc --noEmit`), `lint` (`biome check .`), `test` (`vitest run`), `test:e2e` (`playwright test`), `db:generate`, `db:migrate` (los dos últimos los completa E03-US03-T01).
  - `lefthook.yml` existente: confirmar que sus comandos coinciden con estos scripts.
  - Sin `NEXT_PUBLIC_*` salvo las 2 de PostHog en `.env.example`.
- **Tests obligatorios:**
  - [ ] `src/app/smoke.spec.ts`: Vitest arranca (1 test trivial que importa `@/` para validar el alias)
  - [ ] `tests/e2e/smoke.spec.ts`: `/` responde 200 con `<html lang="en">`
- **Verificación determinista (PowerShell):**
  ```powershell
  pnpm install; if ($?) { pnpm install --frozen-lockfile }; if ($?) { pnpm typecheck }; if ($?) { pnpm lint }; if ($?) { pnpm test }; if ($?) { pnpm build }; if ($?) { pnpm exec playwright install chromium }; if ($?) { pnpm test:e2e }
  ```

### E01-US01-T02: Definir el schema Zod `CvContent` con ids estables
- **Modelo:** `[Opus]`
- **Skill ejecutor:** `/api-builder` (TDD de dominio)
- **Depende de:** E01-US01-T01
- **Archivos:** `cv-content.schema.ts`, `cv-content.schema.spec.ts`
- **Especificación:**
  - `export const CvContentSchema` con los límites exactos de la historia (borde 2): `name`, `role`, `summary`, `contact { email: z.email(), linkedinUrl: z.url() }`, `experience[]` (`id`, `company`, `title`, `start`, `end|null`, `location`, `bullets`, `tech`, `note?`), `education[]` (`id`, `institution`, `degree`, `status: 'completed'|'not-completed'|'in-progress'`, `start`, `end|null`), `skills[] { id, group, items }`, `languages[] { name, level }`, `certifications[]` (puede ser vacío), `impactStats` (longitud 4, unión discriminada por `kind`: `{ kind: 'static', id, figure: 1–4 chars, caption: 1–80 }` | `{ kind: 'build-hours', id }`, como máximo 1 de este tipo), `highlights` (longitud 3, `{ id, text, sectionId }`), `availability`.
  - `PlainText = z.string().refine(s => !/[<>]/.test(s))` aplicado a todo texto.
  - `superRefine` global: ids únicos (mensaje exacto `Duplicate section id: <id>`); `highlights[].sectionId` existe; ningún string coincide con `PHONE_PATTERN = /\+?\d(?:[\s.\-()]*\d){8,}/` y no existe clave `phone`.
  - `export type CvContent = z.infer<…>`; `export type SectionId = string` con marca (`z.string().brand<'SectionId'>()`) y `export function sectionIdsOf(cv: CvContent): ReadonlySet<SectionId>`.
- **Tests obligatorios:**
  - [ ] Contenido válido mínimo → parse ok
  - [ ] `experience: []` → error con ruta `experience`
  - [ ] Falta `role` → error con ruta `role`
  - [ ] Ids duplicados → `Duplicate section id: exp-ubix`
  - [ ] Id no kebab-case (`Exp_Ubix`) → error
  - [ ] Texto con `<script>` → error
  - [ ] String con `+34 600 000 000` en un bullet → error de teléfono
  - [ ] `highlights[].sectionId` inexistente → error
- **Verificación determinista (PowerShell):**
  ```powershell
  pnpm vitest run src/modules/profile/domain; if ($?) { pnpm typecheck }
  ```

### E01-US01-T03: Escribir `cv.ts` con los hechos confirmados y validarlo en build
- **Modelo:** `[Opus]` (fidelidad de hechos: es lo que la IA citará)
- **Skill ejecutor:** `/api-builder`
- **Depende de:** E01-US01-T02
- **Archivos:** `content/cv.ts`, `infrastructure/load-cv.ts`, `infrastructure/load-cv.spec.ts`
- **Especificación:**
  - Fuente: `source/Profile (2).pdf` (no versionado) + hechos de AGENTS.md §4 + decisiones A-01 (highlights) y A-04 (títulos y notas). **Prohibido** copiar teléfono, "B.T. in Software Programming", "AWS Cloud Practitioner", "6+ years".
  - Ids: `exp-ubix`, `exp-santander`, `exp-codem-ipsum` (más los que existan en el perfil), `edu-utn`, `edu-master-ai`, `skills-*`.
  - El email entra como `contact.email` (lo ofusca la UI, A-03).
  - `impactStats`: 3 cifras `kind: 'static'` verificables en el perfil (ej. `7+` años) y `{ id: 'stat-build', kind: 'build-hours' }`, que resuelve E01-US02-T04 en build (A-02).
  - `export function loadCv(): CvContent` → `CvContentSchema.parse(cv)`; se llama en módulo de página, así un error rompe `pnpm build`.
- **Tests obligatorios:**
  - [ ] `loadCv()` no lanza con el contenido real
  - [ ] Snapshot de `JSON.stringify(loadCv())` (determinismo)
  - [ ] Recorrido profundo: ninguna clave `phone`, ningún string con `PHONE_PATTERN`, ningún "Resume 2026", "AWS Certified" o "Cloud Practitioner"
  - [ ] `edu-utn.status === 'not-completed'`; existe `languages` English C1
- **Verificación determinista (PowerShell):**
  ```powershell
  pnpm vitest run src/modules/profile; if ($?) { pnpm typecheck }; if ($?) { pnpm build }
  ```
- **Revisión humana obligatoria:** el owner lee el resumen del contenido en el PR antes del merge (criterio de lanzamiento del PRD).

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | Se cuela el teléfono o un hecho erróneo del PDF viejo (AWS, UTN completada, 6+ años) | Recorrido profundo de T03 + revisión del owner |
| 2 | Ids duplicados o no kebab-case rompen anclas y citas | Tests de T02 (duplicado y regex) |
| 3 | La cifra de horas se escribe a mano (viola A-02) | Unión discriminada `build-hours` en el schema; test de T03 |
| 4 | HTML en el contenido llega al DOM o al prompt | `PlainText` en T02 |
| 5 | El build no falla con contenido inválido (validación solo en tests) | `loadCv()` invocado desde la página; verificación con `pnpm build` en T03 |
