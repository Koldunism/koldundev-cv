# Historias de Usuario — Épica E-04: Job Fit (P1)

- **PRD de referencia:** `docs/01-discovery/PRD.md` (E-04, P1: primera en el plan de recorte) · UX: `user-flows.md` §F3 · Arquitectura: ADR-004 §2.3 (Structured Outputs, validación de evidencia), ADR-005, `system-design.md` §3
- **Estado:** Implemented (2026-12-22, PR #113; probado en producción por el owner el 2026-12-22)
- **Diseño:** Penpot, archivo "CV Web", página "E04 · Job Fit" (drawer de 720px en escritorio y hoja a pantalla completa en tablet y móvil, con todos los estados de §F3; completada el 2026-12-22 tras el merge, alineada con la implementación y revisada por exportación en 12 tableros: resultado en los tres tamaños, más de 20 requisitos, lento, no es una oferta, texto corto, cargando, límite, presupuesto y regreso desde una cita). Tableros: Desktop 00 entry · 01 empty · 02 short · 03 result · 04 loading · 05 slow · 06 notjd · 07 error · 08 ratelimit · 09 budget · 10 over20 · 11 back-from-citation; Mobile 00 entry · 01 empty · 02 short · 03 result · 04 loading · 06 notjd · 07 error · 08 ratelimit · 09 budget · 11 back-from-citation; Tablet 00 entry · 03 result · 07 error. Aprobación **delegada por el owner el 2026-12-22** ("dale, avanza y no me pidas confirmaciones"), tras elegir el formato drawer como Ask.

> **Regla común de autorización:** `POST /api/job-fit` es público y anónimo, con los mismos controles que `/api/ask`: comprobación de `Origin` (si no coincide → `403`), solo `application/json` (si no → `415`) y límite de peticiones. IDOR no aplica: no se guarda nada por visitante. **El texto de la descripción de puesto nunca se persiste ni se registra en logs** (PRD no-go).

---

## US-01: Analizar una descripción de puesto contra el CV
**Como** *hiring manager* **quiero** pegar la descripción de mi puesto y ver qué requisitos están respaldados por evidencia del CV y cuáles no **para** decidir con datos si avanzo con el candidato.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** una descripción de puesto real de 1 800 caracteres con 12 requisitos
   - **When** el visitante pulsa "Analyze"
   - **Then** `POST /api/job-fit` responde HTTP `200` con un `JobFitResponse` válido, y:
     - Trae `requirements.length` entre 1 y 20, cada uno con `status ∈ {match, partial, gap}`.
     - Los `match` y `partial` tienen ≥ 1 evidencia `{sectionId, quote}`; los `gap` tienen `evidence: []`.
     - El `summary` cuadra (`matched + partial + gap = total`).
     - La UI muestra "**{matched} of {total}** requirements with evidence · **{gap} honest gaps**" y la JobFitTable, con `✓ Match` / `◐ Partial` / `✕ Gap` (icono y texto) y CitationChips en la evidencia.
2. **Caso de fallo / validación (longitud):**
   - **Given** un texto de 150 caracteres (o de 6 001)
   - **When** se pulsa "Analyze"
   - **Then** el cliente muestra "That looks too short to be a job description (min 200 characters)." (o "Please trim it to 6,000 characters (requirements section is enough).") sin enviar; el servidor, ante el mismo caso, responde HTTP `400 ValidationError`
3. **Caso de fallo (no es una descripción de puesto):**
   - **Given** 400 caracteres de una receta de cocina
   - **When** se analiza
   - **Then** HTTP `422` con `{code:"NOT_A_JOB_DESCRIPTION"}`, mensaje "I couldn't find job requirements in that text. Paste a job description to compare." y el texto conservado en el textarea
4. **Caso de fallo (proveedor):**
   - **Given** error o timeout de la API de Claude
   - **When** se analiza
   - **Then** HTTP `502` con `{code:"UPSTREAM_ERROR"}`, mensaje "The analysis failed on my side. Your text is still here." y [Retry]
5. **Más de 20 requisitos:**
   - **Given** una descripción con 35 requisitos
   - **When** se analiza
   - **Then** se devuelven los 20 más específicos y la UI muestra "Showing the 20 most specific requirements."

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Ver la regla común.
2. **Validación y Límites:**
   - `jobDescription` de 200–6 000 caracteres tras `trim`; cuerpo máximo de 32 KB (si se supera → `413`).
   - `requirement` de 1–200 caracteres.
   - `quote` de 1–200 y literal de la sección citada (US-02).
   - `note` de 0–200.
   - `max_tokens` ≈ 4 096; `maxDuration` de la ruta: 60 s (sujeto al límite del plan Hobby verificado en la implementación, ADR-001).
   - p95 objetivo < 15 s.
3. **Estados de UI:**
   - Vacío: título "Check fit with your role", el texto explicativo, el placeholder y el contador `0 / 6000`.
   - Cargando: skeleton de 6 filas de alto fijo; `aria-live` con "Reading the requirements… mapping evidence…"; a los 20 s "Taking longer than usual…" con [Cancel].
   - Error: escenarios 2–4 y `429` (ver el borde 4).
   - Éxito: escenario 1; en móvil cada fila pasa a tarjeta apilada.
   - CTAs finales: "Ask a follow-up" (abre el AskPanel) y "Email me about this role" (`mailto:` con el asunto "About your fit for a role", **sin** incluir el texto de la oferta).
4. **Concurrencia e Idempotencia:**
   - "Analyze" se deshabilita mientras hay una petición en curso; [Cancel] aborta el `fetch` y el servidor propaga el aborto al SDK.
   - Límite de 3 análisis por hora por visitante (clave `job_fit:{HMAC}:{hora}`): al superarlo, HTTP `429` con `retryAfterSec` y "Job Fit is limited to 3 analyses per hour. Try again in {mm:ss}."
   - Comparte el presupuesto global diario con Ask: si se agota, `503` y "Job Fit is resting for today (daily budget reached)."
   - El mismo texto enviado dos veces son dos análisis (sin caché, porque no se guarda el texto).
5. **Datos y Borrado:** No se persiste nada de la petición ni de la respuesta. Los logs del servidor no incluyen el texto (solo longitud y latencia).
6. **Telemetría PostHog:**
   - `job_fit_completed { requirements_count, matched_count, gap_count, latency_ms }` al recibir `200`.
   - `chat_rate_limited { feature: "job_fit" }` al recibir `429` o `503`.

---

## US-02: Evidencia validada en el servidor (sin evidencia inventada)
**Como** owner **quiero** que cada evidencia mostrada exista literalmente en mi CV **para** que Job Fit nunca me atribuya experiencia que no tengo.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** el LLM devuelve `evidence: [{sectionId:"exp-santander", quote:"first public APIs"}]`
   - **When** el servidor valida
   - **Then** la evidencia se mantiene porque `exp-santander` existe y su texto contiene `first public APIs` (comparación sin distinguir mayúsculas y con espacios normalizados)
2. **Caso de fallo (sección inexistente):**
   - **Given** `evidence: [{sectionId:"exp-google", quote:"…"}]`
   - **When** el servidor valida
   - **Then** se descarta esa evidencia; si el requisito se queda sin evidencia válida, su `status` pasa a `gap` y se recalcula el `summary`
3. **Caso de fallo (cita no literal):**
   - **Given** `evidence: [{sectionId:"exp-ubix", quote:"managed 20 engineers"}]` (el CV dice 3)
   - **When** el servidor valida
   - **Then** se descarta por no ser literal y el requisito se degrada (`match` → `partial` si queda otra evidencia válida, o `gap` si no queda ninguna)
4. **Compuerta de CI:**
   - **Given** `evals/job-fit-set.jsonl` (≥ 8 descripciones de puesto reales y anonimizadas, incluidas ofertas que piden tecnologías ausentes del CV, como Kubernetes o Go)
   - **When** se ejecuta el job de evals
   - **Then** el 100% de las evidencias devueltas pasa la validación literal **antes** de la degradación (el modelo no inventa), y los requisitos sobre tecnologías ausentes salen como `gap`

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Validación en el servidor (`application/AnalyzeJobFit`), nunca en el cliente.
2. **Validación y Límites:** `sectionId` debe pertenecer al enum derivado de `CvContent`. La normalización de la `quote` es: minúsculas, espacios colapsados y comillas tipográficas convertidas a ASCII.
3. **Estados de UI:** Los requisitos degradados se muestran como cualquier `gap` o `partial` (el visitante no ve la degradación). Vacío, Cargando y Error: como en US-01.
4. **Concurrencia e Idempotencia:** Validación pura y determinista (tests unitarios con fixtures).
5. **Datos y Borrado:** N/A (sin persistencia).
6. **Telemetría PostHog:** `job_fit_completed` refleja los contadores **después** de la validación.

---

## Decisiones de implementación (2026-12-22)
- **Formato:** drawer modal como Ask (elección del owner). Una cita cierra el drawer, lleva a la sección y deja el botón "↩ Back to Job Fit results", que reabre el mismo resultado.
- **Evidencia con `label`:** cada evidencia lleva `{sectionId, label, quote}` para pintar la CitationChip sin otra búsqueda en el cliente.
- **`truncated`:** la respuesta indica si se mostraron solo los 20 requisitos más específicos ("Showing the 20 most specific requirements.").
- **Regla estricta de gap:** una tecnología parecida o relacionada (otro lenguaje, framework, base de datos, broker, cloud u orquestador) no es evidencia; el requisito sale como `gap`. Ajustada tras la primera corrida real de evals (8/12 → 12/12).
- **Cita literal con límites de palabra** (auditoría 2026-12-22): "Java" dentro de "JavaScript" no es evidencia de Java; la cita tiene que empezar y terminar en un límite de palabra.
- **Etiquetas `<job_description>` coladas en el texto** se quitan hasta que no quede ninguna, también anidadas o con espacios y atributos (auditoría 2026-12-22).
- **Requisitos repetidos:** el servidor muestra una sola vez un requisito repetido (misma redacción normalizada).
- **`matched_count`** de `job_fit_completed` cuenta `match + partial` ("con evidencia"), igual que el titular; `gap_count` cuenta las carencias.
- **400 por caracteres invisibles:** copy nuevo "Please paste plain text: hidden formatting characters are not allowed." (las longitudes se validan en el cliente antes de enviar).
- **"Ask a follow-up"** abre Ask con `entry_point: "job_fit"` (nuevo valor de `chat_started`).
- **Evals:** `evals/job-fit-set.jsonl` (12 casos anonimizados redactados por el agente; revisados y aprobados por el owner el 2026-12-22) y `pnpm eval:job-fit`, en CI con las mismas condiciones que las de Ask.
