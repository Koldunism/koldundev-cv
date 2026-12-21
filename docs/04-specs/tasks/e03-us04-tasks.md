# Plan de Tareas Atómicas — E-03 US-04: Registro de preguntas con retención limitada

- **Historia fuente:** `docs/04-specs/stories/e03-ask-my-cv.md` §US-04
- **Arquitectura fuente:** ADR-002 (Neon + Drizzle solo para el log y el límite), ADR-006 (privacidad: sin IP, 90 días), `system-design.md` §2

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/modules/ask/infrastructure/schema.ts` | Crear | Tabla `ask_questions` (sin IP ni identificador del visitante) |
| `drizzle/0001_*.sql` | Crear (generado) | Migración aditiva de `ask_questions` |
| `src/modules/ask/infrastructure/drizzle-question-log.ts` | Crear | Implementa el puerto `QuestionLog`: inserta y purga > 90 días en la misma transacción |
| `src/modules/ask/infrastructure/drizzle-question-log.int.spec.ts` | Crear | Integración contra Postgres de Docker |
| `src/modules/ask/infrastructure/container.ts` | Modificar | Inyectar `DrizzleQuestionLog` |
| `scripts/questions-list.ts` | Crear | `pnpm questions:list --days N` para el owner |
| `scripts/questions-list.spec.ts` | Crear | Parseo de argumentos y formato de salida |
| `package.json` | Modificar | Script `questions:list` |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 Schema + migración] --> T02[T02 DrizzleQuestionLog]
  T02 --> T03[T03 Script del owner]
  T02 --> C[container.ts]
```
Depende de E03-US03-T01 (Drizzle configurado) y de E03-US01-T03 (puerto `QuestionLog`).

## 3. Tareas Atómicas

### E03-US04-T01: Migrar la tabla `ask_questions`
- **Modelo:** `[Opus]` · **Skill:** `/db-modeler` · **Depende de:** E03-US03-T01
- **Especificación:** `ask_questions(id uuid pk default gen_random_uuid(), question text not null check 1–500, refused boolean not null, citations_count integer not null check ≥ 0, latency_ms integer not null check ≥ 0, model text not null check 1–64, created_at timestamptz not null default now())` + índice en `created_at`. Migración solo aditiva con `SET LOCAL lock_timeout = '2s'`.
- **Tests obligatorios:** `pnpm db:migrate` idempotente; ninguna columna de IP ni de visitante.
- **Verificación (PowerShell):** `pnpm db:generate; if ($?) { pnpm db:migrate }; if ($?) { pnpm db:migrate }`

### E03-US04-T02: Implementar `DrizzleQuestionLog`
- **Modelo:** `[Opus]` · **Skill:** `/api-builder` · **Depende de:** E03-US04-T01
- **Especificación:** `record(entry)` ignora las respuestas no completadas (`completed: false`, sin `done`); valida con Zod (`question` 1–500, `latency_ms` entero ≥ 0, `model` 1–64); en una transacción borra las filas con `created_at < now - 90 días` e inserta la nueva con el modelo que respondió (`entry.model`, informado por el gateway desde `message_start` y cada bloque `fallback`), o `ASK_MODEL` si no llegó ninguno (#97). Los errores los registra `AskQuestion` sin el texto de la pregunta y no se reintenta.
- **Tests obligatorios (integración):**
  - [ ] Una respuesta completada inserta una fila con los campos de US-04 y sin IP
  - [ ] Una respuesta abortada no inserta nada
  - [ ] Filas de hace 91 días se borran al insertar; las de hace 89 días se conservan
- **Verificación (PowerShell):** `pnpm vitest run src/modules/ask/infrastructure/drizzle-question-log.int.spec.ts`

### E03-US04-T03: Script `pnpm questions:list --days N`
- **Modelo:** `[Sonnet]` · **Skill:** `/api-builder` · **Depende de:** E03-US04-T02
- **Especificación:** lee `DATABASE_URL` (por defecto la de `.env.local`; para producción el owner exporta la cadena de Neon en su terminal); imprime fecha UTC, `refused` y la pregunta, ordenadas por fecha descendente, con `limit` 500. `--days` entero 1–90 (por defecto 7). No existe ninguna ruta HTTP que lea la tabla.
- **Tests obligatorios:** `--days abc` y `--days 0` fallan con mensaje; formato de línea estable.
- **Verificación (PowerShell):** `pnpm vitest run scripts/questions-list.spec.ts; if ($?) { pnpm questions:list --days 7 }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | Se guarda la IP o un identificador del visitante | Revisión del SQL generado + test de fila sin IP |
| 2 | La purga de 90 días nunca corre | Test de integración con filas de 91 días |
| 3 | Un fallo de la base rompe la respuesta al visitante | Test de `AskQuestion` "still delivers the answer when the log fails" |
| 4 | Se registran respuestas abortadas como completadas | Test de integración con `completed: false` |
| 5 | El texto de la pregunta aparece en logs del servidor | Revisión de `console.*` (solo nombres de error) |
