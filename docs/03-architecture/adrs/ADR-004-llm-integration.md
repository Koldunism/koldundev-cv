# ADR-004: Integración con la API de Claude — Citations nativas para Ask, Structured Outputs para Job Fit

- **Fecha:** 2026-12-19
- **Estado:** Aceptado. Modelo: **opción A (Claude Opus 5.5, `effort: "low"`) en ambas rutas**, elegida por el usuario el 2026-12-19

## 1. Contexto
- E-03 exige respuestas **con citas de la sección del CV** y negativa ante lo que esté fuera de alcance.
- E-04 exige una tabla estructurada requisito → evidencia o carencia.
- Restricción de la API verificada en la documentación del skill `claude-api` (2026-12-19): **Citations (`citations: {enabled: true}` en bloques `document`) es incompatible con `output_config.format` (Structured Outputs): devuelve un 400.** Por eso las dos funcionalidades no pueden usar el mismo mecanismo.
- Presupuesto ≤ 10 USD/mes; guardrail de fidelidad del 100%.

## 2. Decisión
1. **SDK oficial `@anthropic-ai/sdk` (TypeScript)**, solo en el servidor, a través de un puerto `LlmGateway` en `application/` con un adaptador `AnthropicLlmGateway` en `infrastructure/`. El dominio no importa el SDK.
2. **Ask my CV (`/api/ask`):**
   - El CV se serializa en **bloques `document` de contenido personalizado, uno por sección o ítem**, con `title` igual al `sectionId`. Las Citations nativas devuelven la ubicación del bloque citado, que se mapea a `sectionId` → `CitationChip`.
   - **Streaming** (`messages.stream`) hacia el cliente como NDJSON con eventos `text` | `citation` | `done` | `error`.
   - **Prompt caching** del bloque estable (system prompt + documentos del CV); se verifica con `usage.cache_read_input_tokens`.
   - **Historial:** hasta 10 turnos enviados por el cliente (sin memoria en el servidor, PRD no-go) y validados con Zod.
3. **Job Fit (`/api/job-fit`):**
   - **Structured Outputs** con un schema Zod (`messages.parse` / `output_config.format`). Cada requisito lleva `status` y `evidence[]` con `sectionId` (enum de los ids reales del CV) más una cita textual corta.
   - **Validación posterior en el servidor:** se descarta cualquier `sectionId` inexistente y se comprueba que la cita textual aparezca en esa sección. Si la evidencia no supera la validación, el requisito se degrada a `gap`.
   - Sin streaming hacia el cliente (la respuesta es un JSON completo); el servidor usa streaming interno si `max_tokens` lo requiere.
4. **Modelo: opción A, elegida por el usuario el 2026-12-19.** Alternativas evaluadas:

| Opción | Precio entrada / salida por 1M tokens (tabla del skill `claude-api`, caché 2026-11-03) | Coste estimado por pregunta Ask (≈ 6k tokens de entrada con caché + ≈ 0.8k de salida) | Coste estimado por Job Fit (≈ 9k de entrada + ≈ 2.5k de salida) | Con 10 USD/mes | Riesgo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Claude Opus 5.5** (`claude-opus-5-5`), `effort: "low"` | $4 / $20 (lectura de caché $0.20) | ≈ $0.02 | ≈ $0.06–0.09 | ≈ 400 preguntas o ≈ 120 Job Fit | Más latencia hasta el primer token (pensamiento adaptativo siempre activo); se vigila contra el NFR p95 < 3 s |
| **B. Claude Haiku 5.5** (`claude-haiku-5-5`) | $0.10 / $0.50 | ≈ $0.001 | ≈ $0.002 | ≈ 10 000 preguntas | Menor capacidad de razonamiento: mayor riesgo en la batería adversarial y en carencias sutiles de Job Fit |
| C. Mixto: Haiku 5.5 para Ask y Opus 5.5 para Job Fit | — | ≈ $0.001 | ≈ $0.06–0.09 | — | Dos configuraciones que evaluar |

   *Las estimaciones son aproximadas y se medirán con `usage` real en la batería de evals antes de publicar.*

   **Recomendación de arquitectura:** empezar con **A (Opus 5.5, `effort: "low"`) en las dos rutas**. Fidelidad y honestidad son el supuesto fatal #1 y la tesis del sitio, y el volumen esperado (decenas de interacciones al mes) cabe de sobra en el presupuesto. **Condición de cambio:** si el p95 hasta el primer token de Ask supera 3 s en las evals, Ask pasa a Haiku 5.5 (opción C), siempre que mantenga el 100% en la batería adversarial.
5. **Resiliencia:**
   - Se gestiona `stop_reason: "refusal"` antes de leer el contenido, con un mensaje genérico al usuario.
   - Al usar Opus 5.5 se activa el *fallback* del lado del servidor por defecto que documenta el skill (beta `server-side-fallback-2026-07-01`, `fallbacks: "default"`), verificado en la implementación.
   - Errores tipados del SDK (rate limit, sobrecarga o conexión) → `UpstreamError` (502) con reintento desde la UI.
   - Timeouts explícitos por ruta, coherentes con `maxDuration` (ADR-001).
6. **Fidelidad verificable:** la batería adversarial y de fuera de alcance (Ask) y un set de descripciones de puesto reales (Job Fit) se ejecutan en CI con el modelo real **solo en la rama principal o de forma manual** (cuesta dinero; requiere el secreto en GitHub Actions). En los PR se usan dobles de prueba del `LlmGateway`.
   - **Ámbito de la llamada real (decisión del owner, 2026-12-21):** en un push a `main` la batería llama al modelo solo si cambió algo que puede cambiar una respuesta (`src/modules/ask/`, `src/modules/profile/`, `src/shared/contracts/`, `evals/`, `scripts/evals/`, `package.json`, `pnpm-lock.yaml`; lista en `scripts/evals/should-run-evals.ts`). Si no, el job termina en verde sin llamar y la cadena de deploy no cambia. Ante la duda (sin commit previo, diff ilegible) se ejecuta; la ejecución manual siempre llama al modelo.
   - **Los tests del repo nunca llaman a servicios reales:** `vitest.setup.ts` borra las credenciales y bloquea el HTTP saliente; los tests de integración solo aceptan una base local; los E2E usan dobles (`E2E=1`). Lo comprueba `src/shared/testing/no-real-integrations.spec.ts`.

## 3. Alternativas Evaluadas
| Opción | Ventajas | Desventajas / Riesgos |
| :--- | :--- | :--- |
| **Citations nativas (Ask) + Structured Outputs (Job Fit) (elegida)** | Cada funcionalidad usa el mecanismo pensado para su forma de salida; citas garantizadas por la API en Ask | Dos patrones de integración que mantener |
| Structured Outputs también en Ask (JSON con `answer` + `sectionIds`) | Un solo patrón | Sin streaming legible de texto; las citas pasan a depender del modelo en vez de la API |
| RAG con base de datos vectorial | — | No-go del PRD: el CV cabe en el contexto |
| SDKs de terceros (ej. capas de abstracción multi-proveedor) | Portabilidad | Capa extra innecesaria; las funcionalidades específicas (Citations, fallbacks) quedan detrás de la abstracción |

## 4. Consecuencias y Plan de Salida
- **Positivas:** las citas de Ask las produce la API, no el modelo; Job Fit no puede devolver evidencia de secciones inexistentes (validado en el servidor).
- **Trade-offs aceptados:** el texto del CV ocupa ~5–6k tokens por petición (amortizado con la caché); las evals con el modelo real tienen coste.
- **Condición de revisión:** gasto mensual > 7 USD, p95 hasta el primer token > 3 s o fidelidad < 100% → reevaluar el modelo y el `effort` por ruta con la subcomand `cost-optimize` / `latency-optimize` del skill `claude-api`.
