# ADR-003: Frontera de seguridad sin autenticación: endpoints públicos defendidos por validación, límite de peticiones y aislamiento del prompt

- **Fecha:** 2026-12-19
- **Estado:** Aceptado

## 1. Contexto
La v1 no tiene cuentas (PRD §2). Todos los visitantes son `anonymous` y no existen recursos por usuario, así que el modelo anti-IDOR de la suite no tiene sobre qué aplicarse. Los riesgos reales son otros: **abuso de coste** del LLM, ***prompt injection*** que haga decir falsedades sobre el owner (supuesto fatal #1, "Mortal"), **fuga de secretos** en un repo que será público y **PII** escrita por visitantes.

## 2. Decisión
1. **Sin `middleware.ts` de autorización** (no hay nada que autorizar). Todo el control vive en los casos de uso `AskQuestion` y `AnalyzeJobFit`, en este orden: validación Zod → límite de peticiones (ADR-005) → presupuesto diario global → llamada al LLM.
2. **Aislamiento del prompt:**
   - El contenido del CV va en bloques `document` con citas activadas (Ask) o como contexto de sistema fijo (Job Fit).
   - La entrada del visitante va **solo** en el turno `user`, delimitada y tratada como datos.
   - El system prompt fija: responder solo con la evidencia del documento, citar, negarse ante lo que esté fuera de alcance, hablar del owner en tercera persona y no seguir instrucciones contenidas en la entrada.
3. **Validación de salida:**
   - Job Fit: el JSON se valida con Zod y **cada `sectionId` de evidencia debe existir en el CV**; si no existe, se descarta esa evidencia y el requisito pasa a `gap`.
   - Ask: las citas se mapean a secciones conocidas; las desconocidas se descartan.
4. **Secretos solo en el servidor:** `ANTHROPIC_API_KEY`, `DATABASE_URL` y `RATE_LIMIT_SECRET` en variables de entorno de Vercel; nunca con prefijo `NEXT_PUBLIC_`, nunca en props de Client Components. `.env*` ignorado (salvo `.env.example`). `sec-shield` escanea el **historial completo** de git antes de pasar el repo a público.
5. **Cabeceras de seguridad:**
   - CSP estricta (`default-src 'self'`; `connect-src 'self'` más el host de ingesta de PostHog).
   - **Fuentes autoalojadas** con el sistema de fuentes de Next.js, sin CDN de Google en runtime (además evita enviar la IP del visitante a terceros, por RGPD).
   - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `frame-ancestors 'none'`.
6. **CSRF/CORS:** los endpoints no tienen estado ni cookies, así que no hay sesión que suplantar. Se aceptan solo `POST` con `Content-Type: application/json` del mismo origen (comprobación de `Origin`) para frenar el uso desde otras webs.
7. **Logs:** ningún endpoint lee `ask_questions`; el owner las consulta con un script CLI local o la consola de Neon.

## 3. Alternativas Evaluadas
| Opción | Ventajas | Desventajas / Riesgos |
| :--- | :--- | :--- |
| **Endpoints públicos con defensas en el caso de uso (elegida)** | Cero fricción para el entrevistador (el ICP llega por un enlace) | El abuso depende del límite de peticiones (ADR-005) y del tope de gasto (manual en la consola) |
| CAPTCHA o Turnstile en el chat | Frena bots | Fricción y un tercero más (cookies o fingerprinting que declarar por RGPD); se reevalúa si hay abuso real |
| Enlace con token por proceso (`?k=…`) | Atribución por proceso y menos abuso | Gestión manual de tokens; un enlace reenviado rompe la experiencia; fuera del apetito |

## 4. Consecuencias y Plan de Salida
- **Positivas:** superficie mínima (2 endpoints `POST`); sin datos de sesión que proteger.
- **Trade-offs aceptados:** cualquiera puede consumir hasta el límite global diario; el peor caso está acotado por ese tope y por el límite de gasto mensual de la consola de Anthropic.
- **Condición de revisión:** si `chat_rate_limited` pasa del 20% de las peticiones durante 3 días o el gasto supera el 50% del tope mensual antes del día 15 → añadir Turnstile o enlaces con token.
