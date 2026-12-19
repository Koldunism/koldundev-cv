# Plan de Tareas Atómicas — E-01 US-04: Widget de disponibilidad horaria

- **Historia fuente:** `docs/04-specs/stories/e01-cv-core.md` §US-04 · Issue #5
- **Arquitectura fuente:** `system-design.md` §2 (`shared` → utilidades de tiempo), §6 hallazgo crítico 2 (hora solo en cliente)

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/shared/time/overlap.ts` | Crear | Funciones puras de zona horaria y solape |
| `src/shared/time/overlap.spec.ts` | Crear | Tests por zona y cambios de horario |
| `src/app/(cv)/_components/timezone-widget.tsx` | Crear | Client Component con alto reservado |
| `src/app/(cv)/_components/summary-view.tsx` | Modificar | Montar el widget |
| `tests/e2e/timezone-widget.spec.ts` | Crear | E2E con `timezoneId` emulado |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 overlap puro] --> T02[T02 TimezoneWidget]
```

## 3. Tareas Atómicas

### E01-US04-T01: Implementar el cálculo puro de hora y solape laboral
- **Modelo:** `[Sonnet]` · **Skill:** `/api-builder` · **Depende de:** E01-US01-T01
- **Archivos:** `overlap.ts`, `overlap.spec.ts`
- **Especificación:**
  - `const OWNER_TZ = 'Europe/Madrid'`; jornada `WORK_START = 9`, `WORK_END = 18` en ambas zonas.
  - `ownerClock(now: Date): { time: 'HH:mm'; utcOffsetLabel: 'UTC+1' | 'UTC+2' }` con `Intl.DateTimeFormat` (nunca un offset fijo).
  - `overlapHours(now: Date, visitorTz: string): number` → entero 0–9, sobre el día laboral del visitante en la fecha de `now`.
  - `describeAvailability(now: Date, visitorTz: string | null): string` con los textos exactos de la historia: same timezone, `~{n}h of overlapping work hours`, `No overlapping work hours (async-friendly)`, o solo la hora de Barcelona si `visitorTz` es `null` o inválida (zona inválida → `RangeError` capturado).
- **Tests obligatorios:**
  - [ ] `America/New_York` martes 09:00 local (invierno) → "Barcelona 15:00 (UTC+1) · Your time 09:00 · ~3h of overlapping work hours"
  - [ ] `Europe/Madrid` → "… · Same timezone"
  - [ ] PST → 0 h → "No overlapping work hours (async-friendly)"; IST, JST, UTC con su valor esperado
  - [ ] Semana de desfase de DST de marzo (EE. UU. ya cambió, Europa no) y último domingo de octubre: offset y solape correctos
  - [ ] Zona `null` y `'Mars/Olympus'` → solo "Barcelona HH:mm (UTC+n)"
- **Verificación (PowerShell):** `pnpm vitest run src/shared/time; if ($?) { pnpm typecheck }`

### E01-US04-T02: Construir el TimezoneWidget sin cambio de layout
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E01-US04-T01, E01-US02-T03
- **Archivos:** `timezone-widget.tsx`, `summary-view.tsx` (modificar), `timezone-widget.spec.ts`
- **Especificación:** render del servidor = solo la ciudad ("Barcelona"; sin offset, que depende del DST) en un contenedor de `min-height` fijo; tras hidratar, `describeAvailability(new Date(), Intl…timeZone)` y `setInterval` 60 s con limpieza. Nada se guarda ni se envía (sin `track`).
- **Tests obligatorios (E2E):**
  - [ ] `timezoneId: 'America/New_York'` + reloj fijado (`page.clock`) → texto del escenario 1
  - [ ] `timezoneId: 'Europe/Madrid'` → "Same timezone"
  - [ ] JS deshabilitado → solo "Barcelona", sin hora ni offset
  - [ ] Alto del contenedor igual antes y después de hidratar
  - [ ] Avanzar el reloj 60 s actualiza la hora
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/timezone-widget.spec.ts }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | Offset fijo UTC+1 equivocado en verano | Tests de DST en T01 |
| 2 | Hora congelada del build en el HTML | E2E sin JS (sin hora) |
| 3 | Hydration mismatch al renderizar la hora en el servidor | Hora solo en `useEffect`; E2E sin errores de consola |
| 4 | CLS al aparecer el texto | E2E de alto + Lighthouse en CI |
| 5 | Fuga de la zona del visitante a la analítica | Revisión: el widget no importa `track` |
