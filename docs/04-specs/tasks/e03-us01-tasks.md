# Plan de Tareas Atómicas — E-03 US-01: Preguntar y recibir una respuesta citada en streaming

- **Historia fuente:** `docs/04-specs/stories/e03-ask-my-cv.md` §US-01 · Issue #10
- **Arquitectura fuente:** `system-design.md` §2–§4, ADR-003, ADR-004 §2.2 y §2.5, ADR-005, `diagrams/ask-request.mmd`

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/shared/contracts/ask.ts` | Crear | Zod `AskRequestSchema`, `TurnSchema`, tipo `AskStreamEvent` |
| `src/shared/contracts/ask.spec.ts` | Crear | Límites de validación |
| `src/shared/errors/domain-errors.ts` | Crear | 6 errores tipados + `DomainErrorCode` + `toHttpStatus()` |
| `src/shared/errors/domain-errors.spec.ts` | Crear | Mapeo a HTTP |
| `src/modules/profile/application/to-citation-documents.ts` | Crear | `CvContent` → bloques `document` de contenido personalizado (uno por sección o ítem) |
| `src/modules/profile/application/to-citation-documents.spec.ts` | Crear | Tests |
| `src/modules/ask/domain/refusal-policy.ts` | Crear | `STANDARD_REFUSAL` (constante) |
| `src/modules/ask/domain/citation-mapper.ts` | Crear | Cita del LLM → `{ sectionId, label }` o descarte |
| `src/modules/ask/application/ports.ts` | Crear | `LlmGateway`, `QuestionLog`, `RateLimiter`, `Clock` |
| `src/modules/ask/application/ask-question.ts` | Crear | Caso de uso `AskQuestion` (async generator de `AskStreamEvent`) |
| `src/modules/ask/application/ask-question.spec.ts` | Crear | Tests con dobles |
| `src/modules/ask/infrastructure/anthropic-llm-gateway.ts` | Crear | Adaptador del SDK `@anthropic-ai/sdk` |
| `src/modules/ask/infrastructure/anthropic-llm-gateway.spec.ts` | Crear | Tests con el cliente del SDK simulado |
| `src/modules/ask/infrastructure/container.ts` | Crear | Composition root (adaptadores reales o dobles por entorno) |
| `src/modules/ask/infrastructure/noop-question-log.ts` | Crear | `QuestionLog` vacío hasta E-03 US-04 |
| `src/app/api/ask/route.ts` | Crear | Route Handler NDJSON, `runtime = 'nodejs'`, `maxDuration = 30` |
| `src/app/api/ask/route.spec.ts` | Crear | Integración del handler con dobles |
| `src/app/(cv)/_components/ask/*.tsx` | Crear | AskPanel, AskMessage, CitationChip, SuggestedQuestions |
| `src/app/(cv)/_lib/ask-stream-client.ts` | Crear | Lector NDJSON con `AbortController` |
| `tests/e2e/ask.spec.ts` | Crear | E2E con `/api/ask` simulado (`page.route`) |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 Contratos y errores] --> T03[T03 AskQuestion]
  T02[T02 Documentos de citas] --> T04[T04 AnthropicLlmGateway]
  P[E03-US02-T01 System prompt] --> T04
  T03 --> T05[T05 Route Handler]
  T04 --> T05
  G[E05-US03-T01 Request guard] --> T05
  RL[E03-US03-T03 DrizzleRateLimiter] --> T05
  T01 --> T06[T06 AskPanel UI]
```

## 3. Tareas Atómicas

### E03-US01-T01: Definir los contratos Zod de Ask y los errores de dominio
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E01-US01-T01
- **Archivos:** `ask.ts`, `ask.spec.ts`, `domain-errors.ts`, `domain-errors.spec.ts`
- **Especificación:**
  - `AskRequestSchema = z.object({ question, history }).strict()`: `question` trim 1–500 sin caracteres de control salvo `\n`; `history` 0–10 `Turn { role: 'user'|'assistant', text: 1–2000 }`, alternando y empezando por `user`.
  - `AskStreamEvent` exactamente como system-design §3.
  - Errores: `ValidationError`, `NotAJobDescriptionError`, `RateLimitedError { retryAfterSec }`, `BudgetExhaustedError`, `UpstreamError`, `ForbiddenOriginError`. `DomainErrorCode = 'VALIDATION_ERROR' | 'NOT_A_JOB_DESCRIPTION' | 'RATE_LIMITED' | 'BUDGET_EXHAUSTED' | 'UPSTREAM_ERROR' | 'FORBIDDEN_ORIGIN'`. `toHttpStatus(code)` → 400/422/429/503/502/403.
- **Tests obligatorios:**
  - [ ] Pregunta de 500 ok, 501 falla, `"   "` falla, `\u0007` falla, `\n` ok
  - [ ] Historial de 11 turnos falla; empieza por `assistant` falla; dos `user` seguidos falla
  - [ ] Clave extra en el cuerpo falla (`strict`)
  - [ ] `toHttpStatus` para los 6 códigos
- **Verificación (PowerShell):** `pnpm vitest run src/shared; if ($?) { pnpm typecheck }`

### E03-US01-T02: Serializar el CV en documentos con título = `sectionId`
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E01-US01-T03
- **Archivos:** `to-citation-documents.ts`, `to-citation-documents.spec.ts`
- **Especificación:** `toCitationDocuments(cv: CvContent): CitationDocument[]`, con `CitationDocument = { sectionId: SectionId; label: string; title: string; text: string }` (tipo propio del dominio, sin importar el SDK). Un documento por ítem de experiencia, formación, grupo de skills, idiomas y disponibilidad. `label` = "§n.m Company" igual que en la vista deep. Orden estable (para la caché del prompt). Consultar el formato vigente de bloques `document` con contenido personalizado en el skill `claude-api` antes de diseñar `text`.
- **Tests obligatorios:**
  - [ ] Un documento por id de `sectionIdsOf(cv)`, sin duplicados
  - [ ] `edu-utn` incluye "not completed"; ningún documento contiene el email ni un teléfono
  - [ ] Dos llamadas devuelven `JSON` idéntico (estabilidad para la caché)
- **Verificación (PowerShell):** `pnpm vitest run src/modules/profile/application/to-citation-documents.spec.ts`

### E03-US01-T03: Implementar el caso de uso `AskQuestion` con puertos
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E03-US01-T01
- **Archivos:** `refusal-policy.ts`, `citation-mapper.ts`, `ports.ts`, `ask-question.ts`, `ask-question.spec.ts`, `noop-question-log.ts`
- **Especificación:**
  - `STANDARD_REFUSAL = "That isn't in Juan's verified CV data, so I won't guess. You could ask about his experience, stack, availability or education."`
  - `LlmGateway.streamAnswer(input: { question; history; signal: AbortSignal }): AsyncIterable<LlmChunk>`, con `LlmChunk = { kind: 'text'; text } | { kind: 'citation'; documentTitle: string } | { kind: 'refusal' } | { kind: 'end' }`.
  - `RateLimiter.consume(input: { feature: 'ask' | 'job_fit'; ip: string | null; now: Date }): Promise<{ ok: true } | { ok: false; error: RateLimitedError | BudgetExhaustedError }>`.
  - `QuestionLog.record(entry: { question; answerChars; citationsCount; refused; latencyMs; completed: boolean })`.
  - `mapCitation(documentTitle, validIds, labels)` → `{ sectionId, label } | null`; citas repetidas a la misma sección se emiten una vez.
  - `AskQuestion.execute(req, ctx): AsyncGenerator<AskStreamEvent>`: 1) `RateLimiter.consume` (antes del LLM); 2) `streamAnswer`; 3) `refusal` → `text: STANDARD_REFUSAL` + `done.refused = true`; 4) excepción del gateway → `error UPSTREAM_ERROR` sin `done`; 5) `QuestionLog.record` **después** de cerrar el stream (`completed: false` si se abortó o falló).
- **Tests obligatorios (dobles en memoria):**
  - [ ] Happy path: secuencia `text… citation(exp-ubix) done{refused:false, citationsCount:1}`
  - [ ] Cita con título inexistente → descartada y `citationsCount` no la cuenta
  - [ ] `refusal` → texto igual a `STANDARD_REFUSAL`, sin citas, `refused: true`
  - [ ] Límite agotado → evento de error, el gateway **no** se llama
  - [ ] El gateway lanza → `error UPSTREAM_ERROR`; el log recibe `completed: false`
  - [ ] Aborto de la señal → el generador termina y el log recibe `completed: false`
- **Verificación (PowerShell):** `pnpm vitest run src/modules/ask/application src/modules/ask/domain; if ($?) { pnpm typecheck }`

### E03-US01-T04: Implementar `AnthropicLlmGateway` con Citations, caché y fallbacks
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` (leer antes el skill `claude-api` y verificar con Context7 / docs de la plataforma) · **Depende de:** E03-US01-T02, E03-US01-T03 (puerto), E03-US02-T01 (system prompt)
- **Archivos:** `anthropic-llm-gateway.ts`, `anthropic-llm-gateway.spec.ts`, `scripts/dev/ask-once.ts` (prueba manual); importa `system-prompt.ts` de E03-US02-T01
- **Especificación:**
  - `model: 'claude-opus-5-5'`, `output_config: { effort: 'low' }`, `max_tokens: 1024`, streaming del SDK, `thinking` omitido (adaptativo por defecto).
  - `system` + documentos del CV con `citations: { enabled: true }` y `cache_control` en el último bloque estable; la pregunta y el historial solo en turnos `user`/`assistant`.
  - Beta `server-side-fallback-2026-07-01` con `fallbacks: 'default'`.
  - `stop_reason === 'refusal'` → `LlmChunk refusal` (se comprueba antes de usar el contenido).
  - La `AbortSignal` se pasa a la petición del SDK.
  - Errores del SDK (`APIError`, timeouts) → `UpstreamError`. Timeout explícito de 25 s (< `maxDuration` 30 s).
  - `ANTHROPIC_API_KEY` solo se lee en el servidor (`import 'server-only'`).
- **Tests obligatorios (cliente del SDK inyectado y simulado):**
  - [ ] La petición construida lleva modelo, `effort`, `max_tokens`, beta, `fallbacks`, `citations` y `cache_control` esperados
  - [ ] El texto del usuario nunca aparece en `system` ni en los documentos
  - [ ] Evento de cita del SDK → `LlmChunk citation` con `documentTitle`
  - [ ] `stop_reason: 'refusal'` → `LlmChunk refusal`
  - [ ] Error 529 simulado → `UpstreamError`
  - [ ] Abortar la señal cancela el stream simulado
- **Verificación (PowerShell):** `pnpm vitest run src/modules/ask/infrastructure; if ($?) { pnpm typecheck }`
- **Prueba real (cuesta dinero, solo con OK del owner):** `pnpm tsx scripts/dev/ask-once.ts "Has he led engineering teams?"` imprime eventos y `usage.cache_read_input_tokens` en la segunda llamada > 0.

### E03-US01-T05: Exponer `POST /api/ask` como stream NDJSON
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E03-US01-T03, E03-US01-T04, E05-US03-T01, E03-US03-T03
- **Archivos:** `route.ts`, `route.spec.ts`, `container.ts`
- **Especificación:** `export const runtime = 'nodejs'`, `export const maxDuration = 30`. Orden: `assertSameOriginJsonPost(req, { maxBytes: 32_768, allowedOrigin })` → `AskRequestSchema.safeParse` (400) → `AskQuestion.execute` → `ReadableStream` de líneas JSON (`application/x-ndjson`). Si el primer evento es un error de límite o presupuesto: HTTP 429 (con `Retry-After`) o 503 y cuerpo JSON en vez de stream. `req.signal` se propaga al caso de uso. IP desde la cabecera de la plataforma (`x-forwarded-for`, primer valor) → `null` si no existe. `container.ts` usa dobles cuando `LLM_GATEWAY=fake` (CI de PR y E2E).
- **Tests obligatorios (integración, handler invocado con `Request`):**
  - [ ] 200 + `content-type: application/x-ndjson` + última línea `done`
  - [ ] Pregunta de 501 caracteres → 400 y el gateway no se llama
  - [ ] `Origin: https://evil.example` → 403 `{code:"FORBIDDEN_ORIGIN"}` y el limitador no se llama
  - [ ] Límite agotado → 429 + `Retry-After`; presupuesto → 503
  - [ ] Gateway falla antes del primer byte → 502
  - [ ] Cuerpo de 33 KB → 413
- **Verificación (PowerShell):** `pnpm vitest run src/app/api/ask; if ($?) { pnpm typecheck }; if ($?) { pnpm build }`

### E03-US01-T06: Construir el AskPanel con streaming, citas y estados
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E03-US01-T01, E01-US03-T02 (`track`), E01-US03-T01 (anclas)
- **Diseño:** Penpot `New File 1`, páginas `E03 · Ask — Desktop 1440 / Tablet 768 / Mobile 375` (estados empty, loading, thinking, answer, refusal, validation, error, long, citation, minimized). Aprobado por el owner el 2026-12-20.
- **Archivos:** `ask/*.tsx`, `ask-stream-client.ts`, `tests/e2e/ask.spec.ts`
- **Especificación:**
  - Vacío: "Ask this document", subtítulo, 3 preguntas sugeridas (A-06: "Has he led engineering teams?", "What did he build at Santander?", "Is he open to remote or hybrid roles?") y el aviso de privacidad.
  - Cargando: skeleton de 2 líneas hasta el primer `text`; "Still thinking…" a los 8 s; [Stop] → `AbortController.abort()`.
  - Respuesta: `> pregunta` en mono, texto progresivo renderizado como texto (nunca `dangerouslySetInnerHTML`), CitationChips desde `sectionId` → `href="#<id>"` (cambia a la vista deep si hace falta). Región `aria-live="polite"` que anuncia solo la respuesta completa.
  - Validación cliente: "Type a question (max 500 characters)."; el texto se conserva. "Send" deshabilitado durante el stream.
  - Error UPSTREAM: "Something went wrong on my side. Your question is still here." + [Retry] (nueva petición).
  - Móvil (375 px): *bottom sheet*; al pulsar un chip se minimiza y hace scroll al `§`.
  - Historial en memoria (máx. 10 turnos enviados).
  - `track('chat_started', { entry_point })` en la primera pregunta; `track('chat_answer_received', { latency_ms, citations_count, refused, turn_index })` al recibir `done`.
- **Implementación (2026-12-21):** los E2E corren contra la ruta `/api/ask` real con los dobles de `E2E=1` (marcadores en la pregunta, `src/modules/ask/infrastructure/e2e-doubles.ts`), porque `.claude/rules/40-testing-tdd.md` prohíbe mockear el backend propio con `page.route`. El chip usa el nombre corto de la empresa del contenido del CV (`shortName: "UBIX"`, decisión del owner 2026-12-21): "§1.1 UBIX". Bugs encontrados con clics reales y cubiertos: doble clic en Send cancelaba la pregunta y Stop la reenviaba.
- **Tests obligatorios (E2E contra la ruta real con dobles `E2E=1`):**
  - [ ] Pregunta sugerida → texto progresivo + chip "§1.1 UBIX" que lleva a `#exp-ubix`
  - [ ] 501 caracteres → mensaje de validación, ninguna petición enviada
  - [ ] Doble clic en Send → una sola petición
  - [ ] Respuesta `error UPSTREAM_ERROR` → copy + [Retry] reenvía
  - [ ] [Stop] aborta la petición (la ruta simulada registra el aborto)
  - [ ] Texto con `<img src=x onerror=…>` se muestra literal
  - [ ] 375 px: bottom sheet y chip con scroll
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/ask.spec.ts }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | El aborto del cliente no corta el stream del SDK (Denial of Wallet) | T03 (aborto) + T04 (señal al SDK) + T06 ([Stop]) |
| 2 | XSS por renderizar el texto del LLM como HTML | E2E de T06 con payload HTML |
| 3 | Citas a secciones inexistentes o duplicadas en la UI | T03 (`mapCitation`) |
| 4 | El límite se aplica después de llamar al LLM, o el 403 consume límite | T03 (orden) + T05 (403 sin limitador) |
| 5 | La clave de API o el CV completo llegan al bundle del cliente | `server-only` en T04; `/sec-shield` busca la clave en `.next/static` |
