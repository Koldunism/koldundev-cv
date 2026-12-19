# Plan de Tareas Atómicas — E-05 US-03: Endurecimiento HTTP (cabeceras y origen)

- **Historia fuente:** `docs/04-specs/stories/e05-launch-analytics-privacy.md` §US-03 · Issue #18
- **Arquitectura fuente:** ADR-003 §5, `system-design.md` §4 (Spoofing, XSS)

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/shared/http/request-guard.ts` | Crear | `assertSameOriginJsonPost(req, opts)` |
| `src/shared/http/request-guard.spec.ts` | Crear | Tests unitarios |
| `src/shared/http/security-headers.ts` | Crear | `buildSecurityHeaders({ posthogHost })` y la CSP |
| `src/shared/http/security-headers.spec.ts` | Crear | Tests de la CSP |
| `next.config.ts` | Modificar | `headers()` + `experimental.sri` |
| `tests/e2e/security-headers.spec.ts` | Crear | Cabeceras reales, sin errores de CSP, 405/415 |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 Request guard] --> RH[E03-US01-T05]
  T02[T02 Cabeceras y CSP] --> T03[T03 E2E de cabeceras]
  T01 --> T03
```

## 3. Tareas Atómicas

### E05-US03-T01: Implementar la guarda de origen, método, tipo y tamaño
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E01-US01-T01, E03-US01-T01 (errores)
- **Archivos:** `request-guard.ts`, `request-guard.spec.ts`
- **Especificación:** `assertSameOriginJsonPost(req: Request, opts: { maxBytes: number; allowedOrigin: string }): Promise<GuardResult>`, con `GuardResult = { ok: true; body: unknown } | { ok: false; response: Response }`. Reglas, en orden: método ≠ POST → 405 con `Allow: POST`; `Origin` ausente o distinto de `allowedOrigin` → 403 `{code:"FORBIDDEN_ORIGIN"}`; `Content-Type` sin `application/json` → 415; cuerpo > `maxBytes` (leído en streaming, sin confiar en `Content-Length`) → 413; JSON inválido → 400 `VALIDATION_ERROR`. Cuerpos de error sin detalles internos. `allowedOrigin` sale de `SITE_URL` (variable de servidor que se añade a `.env.example`), y en preview de Vercel de `VERCEL_URL`.
- **Tests obligatorios:**
  - [ ] GET → 405 + `Allow`
  - [ ] `Origin: https://evil.example` → 403; sin `Origin` → 403
  - [ ] `text/plain` → 415
  - [ ] 33 KB sin `Content-Length` → 413
  - [ ] JSON roto → 400; válido → `ok: true` con el cuerpo
- **Verificación (PowerShell):** `pnpm vitest run src/shared/http/request-guard.spec.ts; if ($?) { pnpm typecheck }`

### E05-US03-T02: Configurar las cabeceras de seguridad y una CSP estricta compatible con SSG
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E01-US02-T01 (fuentes autoalojadas)
- **Archivos:** `security-headers.ts`, `security-headers.spec.ts`, `next.config.ts`
- **Especificación:**
  - CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://eu.i.posthog.com; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`. Confirmar el host de ingesta UE de PostHog en su documentación (Context7) antes de fijarlo.
  - **Sin nonces:** los nonces obligan a renderizar cada página en el servidor y rompen el SSG de ADR-001. Se usa el SRI experimental de Next.js (`experimental.sri: { algorithm: 'sha256' }`), que añade hashes calculados en build. Verificar con Context7 si funciona con el bundler por defecto (Turbopack); si solo funciona con webpack, el script `build` pasa a `next build --webpack` y se justifica en el PR.
  - Si quedan scripts en línea que la CSP bloquea, **detener y escalar** al owner (no añadir `'unsafe-inline'` a `script-src`).
  - Resto: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`.
- **Tests obligatorios:**
  - [ ] La CSP generada contiene todas las directivas y no contiene `unsafe-eval` ni `'unsafe-inline'` en `script-src`
  - [ ] `connect-src` incluye el host de PostHog y nada más externo
- **Verificación (PowerShell):** `pnpm vitest run src/shared/http/security-headers.spec.ts; if ($?) { pnpm build }`

### E05-US03-T03: Verificar cabeceras, CSP y métodos en el build real
- **Modelo:** `[Sonnet]` · **Skill:** `/qa-verifier` · **Depende de:** E05-US03-T01, E05-US03-T02, E03-US01-T05
- **Archivos:** `tests/e2e/security-headers.spec.ts`
- **Tests obligatorios (contra `pnpm start`):**
  - [ ] `/` devuelve las 5 cabeceras con sus valores exactos
  - [ ] La consola no muestra violaciones de CSP en `/`, `/?view=deep` y al abrir el AskPanel
  - [ ] La página hidrata con la CSP activa (el ViewToggle funciona)
  - [ ] Ninguna petición a `fonts.googleapis.com` ni `fonts.gstatic.com`
  - [ ] `GET /api/ask` → 405; `POST` con `text/plain` → 415, sin trazas en el cuerpo
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/security-headers.spec.ts }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | La CSP bloquea la hidratación y la web queda sin interactividad | E2E de T03 (ViewToggle funciona, consola limpia) |
| 2 | Se añade `'unsafe-inline'` a `script-src` "para que funcione" | Test de T02 + regla de escalado |
| 3 | Comprobar `Origin` solo si viene (sin `Origin` pasa) | T01: sin `Origin` → 403 |
| 4 | Límite de tamaño basado en `Content-Length` (evitable) | T01: 33 KB sin cabecera |
| 5 | Previews de Vercel rechazadas por un origen fijo | `allowedOrigin` desde `VERCEL_URL` en preview; prueba manual en el primer preview |
