# Plan de Tareas Atómicas — E-03 US-03: Límite por visitante y presupuesto diario global

- **Historia fuente:** `docs/04-specs/stories/e03-ask-my-cv.md` §US-03 · Issue #12
- **Arquitectura fuente:** ADR-002 (Neon + Drizzle), ADR-005, `system-design.md` §2 (`rate-limit`), §5 (`DATABASE_URL` / `DIRECT_URL`)

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `drizzle.config.ts` | Crear | Drizzle Kit con `DIRECT_URL` |
| `src/shared/db/client.ts` | Crear | `getDb()`: driver HTTP de Neon en runtime; `createTestDb(url)` con `pg` para tests |
| `src/modules/rate-limit/infrastructure/schema.ts` | Crear | Tabla `rate_limit_buckets` |
| `drizzle/0000_*.sql` | Crear (generado) | Migración inicial |
| `src/modules/rate-limit/domain/policy.ts` | Crear | Límites, ventanas fijas UTC y `retryAfterSec` |
| `src/modules/rate-limit/domain/visitor-key.ts` | Crear | `visitorKey(ip, secret, now)` con HMAC-SHA256 |
| `src/modules/rate-limit/domain/*.spec.ts` | Crear | Tests puros |
| `src/modules/rate-limit/infrastructure/drizzle-rate-limiter.ts` | Crear | Implementa el puerto `RateLimiter` |
| `src/modules/rate-limit/infrastructure/drizzle-rate-limiter.int.spec.ts` | Crear | Integración contra Postgres de Docker |
| `src/modules/ask/infrastructure/container.ts` | Modificar | Inyectar `DrizzleRateLimiter` |
| `src/app/(cv)/_components/ask/rate-limit-notice.tsx` | Crear | Estados 429 (cuenta atrás) y 503 |
| `tests/e2e/ask-rate-limit.spec.ts` | Crear | E2E con respuestas simuladas |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 Drizzle + schema + migración] --> T03[T03 DrizzleRateLimiter]
  T02[T02 Política y clave HMAC] --> T03
  T03 --> RH[E03-US01-T05 Route Handler]
  T04[T04 UI 429/503]
```

## 3. Tareas Atómicas

### E03-US03-T01: Configurar Drizzle y migrar la tabla `rate_limit_buckets`
- **Modelo:** `[Opus]` · **Skill:** `/db-modeler` · **Depende de:** E01-US01-T01
- **Archivos:** `drizzle.config.ts`, `client.ts`, `schema.ts`, `drizzle/0000_*.sql`, `package.json` (scripts `db:generate`, `db:migrate`), `infra/docker-compose.dev.yml` (revisar)
- **Especificación:** `rate_limit_buckets(key text primary key, count integer not null default 0, expires_at timestamptz not null)` + índice en `expires_at`. Sin columnas de IP. `/db-modeler` decide entre Postgres en Docker o una rama de Neon para desarrollo y lo documenta en el PR. `DATABASE_URL` (pooler, runtime) y `DIRECT_URL` (migraciones) solo en el servidor.
- **Tests obligatorios:**
  - [ ] `pnpm db:migrate` aplica sobre una base vacía y es idempotente (segunda ejecución sin cambios)
  - [ ] Ninguna columna se llama `ip` ni guarda direcciones (revisión del SQL generado)
- **Verificación (PowerShell):** `docker compose -f infra/docker-compose.dev.yml up -d; if ($?) { pnpm db:generate }; if ($?) { pnpm db:migrate }; if ($?) { pnpm db:migrate }`

### E03-US03-T02: Implementar la política de ventanas y la clave HMAC del visitante
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E01-US01-T01
- **Archivos:** `policy.ts`, `visitor-key.ts`, `policy.spec.ts`, `visitor-key.spec.ts`
- **Especificación:**
  - `LIMITS = { ask: { max: 10, windowSec: 600 }, job_fit: { max: 3, windowSec: 3600 } }`.
  - `windowStart(now, windowSec)` alineado a UTC; `retryAfterSec(now, windowSec)` = segundos hasta el fin de la ventana (≥ 1).
  - `visitorKey(feature, ip, secret, now)` = `` `${feature}:${hex(HMAC-SHA256(ip ?? 'unknown', secret + yyyy-mm-dd))}:${windowStartEpoch}` `` con `node:crypto`.
  - `globalKey(now)` = `global:YYYY-MM-DD`; `dailyCap()` lee `DAILY_LLM_CALL_CAP` (entero > 0; por defecto 300).
- **Tests obligatorios:**
  - [ ] Para `203.0.113.7` la clave no contiene la IP y cambia al cambiar de día UTC
  - [ ] Misma IP y misma ventana → misma clave; ventana siguiente → otra
  - [ ] `retryAfterSec` a las 10:07:30 con ventana de 600 s → 150
  - [ ] `ip = null` → clave con hash de `unknown`
  - [ ] `DAILY_LLM_CALL_CAP='abc'` → error de configuración al iniciar
- **Verificación (PowerShell):** `pnpm vitest run src/modules/rate-limit/domain`

### E03-US03-T03: Implementar `DrizzleRateLimiter` atómico con presupuesto global
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E03-US03-T01, E03-US03-T02, E03-US01-T03 (puerto)
- **Archivos:** `drizzle-rate-limiter.ts`, `drizzle-rate-limiter.int.spec.ts`, `container.ts` (modificar)
- **Especificación:** `consume()` hace, en este orden: 1) incremento del visitante con `INSERT … ON CONFLICT (key) DO UPDATE SET count = rate_limit_buckets.count + 1 RETURNING count`; si `count > max` → `RateLimitedError(retryAfterSec)` sin tocar el global; 2) incremento de `global:YYYY-MM-DD`; si `> dailyCap` → `BudgetExhaustedError`; 3) borrado oportunista `DELETE … WHERE expires_at < now()` (sin bloquear la respuesta, errores registrados y tragados). El 403 de origen ocurre antes y nunca llega aquí.
- **Tests obligatorios (integración con Postgres de Docker; job con `services: postgres` en CI):**
  - [ ] 10 peticiones ok y la 11.ª → `RateLimitedError` con `retryAfterSec` correcto
  - [ ] Concurrencia: con `count = 9`, 2 `consume()` en paralelo → exactamente 1 ok y 1 rechazada
  - [ ] Global al tope (300) → `BudgetExhaustedError` para cualquier visitante
  - [ ] Filas caducadas se borran tras una inserción
  - [ ] Ninguna fila contiene la IP en claro
- **Verificación (PowerShell):** `docker compose -f infra/docker-compose.dev.yml up -d; if ($?) { pnpm vitest run src/modules/rate-limit/infrastructure }`

### E03-US03-T04: Mostrar los estados de límite (429) y presupuesto (503) en el AskPanel
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E03-US01-T06
- **Diseño:** Penpot `New File 1`, estados `ratelimit` y `budget` de las páginas `E03 · Ask — Desktop 1440 / Tablet 768 / Mobile 375`. Aprobado por el owner el 2026-12-20.
- **Archivos:** `rate-limit-notice.tsx`, `tests/e2e/ask-rate-limit.spec.ts`
- **Especificación:** 429 → "You've reached the question limit for now. Try again in {mm:ss}, or read the full CV below.", input deshabilitado, cuenta atrás cada 1 s desde `retryAfterSec` que rehabilita el input en 0. 503 → "Ask is resting for today (daily budget reached). The full CV and Job Fit's evidence are below." `track('chat_rate_limited', { feature: 'chat' })` en ambos casos.
- **Tests obligatorios (E2E con `page.route` y `page.clock`):**
  - [ ] 429 con `retryAfterSec: 65` → "01:05", input deshabilitado; avanzar 65 s → input habilitado
  - [ ] 503 → copy exacto, sin cuenta atrás
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/ask-rate-limit.spec.ts }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | Condición de carrera: leer y luego escribir permite 11 peticiones | Test de concurrencia en T03 |
| 2 | La IP queda en claro en la base o en logs | T02 + T03 (filas sin IP); revisión de `console.*` |
| 3 | Un visitante bloqueado consume presupuesto global | T03 orden 1 → 2 |
| 4 | El driver HTTP de Neon no soporta la sentencia atómica en runtime | Prueba manual contra la rama de Neon en el PR de T03 |
| 5 | Cuenta atrás desincronizada o que nunca rehabilita | E2E de T04 con reloj simulado |
