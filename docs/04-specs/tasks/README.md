# Planes de tareas atómicas

Un archivo por historia (`<epica>-<historia>-tasks.md`). El plan es la **fuente de verdad** de cada tarea. El GitHub Issue de la tarea (sub-issue de su historia, etiqueta `type:task`) solo sigue su estado en el Project "koldundev-cv v1".

- **IDs globales:** `E01-US01-T01`. El mismo ID se usa en el título del Issue, en el nombre de la rama (`task/e01-us01-t01-<slug>`) y en el commit.
- **Un PR por tarea**, con `Closes #<issue de la tarea>`. La historia se cierra cuando todas sus tareas están en Done y la Definition of Done de la historia se cumple.
- **Comandos de verificación:** PowerShell 5.1. `A; if ($?) { B }` encadena solo si A tuvo éxito.

## Orden del sábado 19 (camino crítico)
```mermaid
graph LR
  S[E01-US01-T01 Scaffold] --> CV[E01-US01-T02 CvContent schema] --> C[E01-US01-T03 cv.ts]
  S --> TOK[E01-US02-T01 Tokens y fuentes]
  C --> VIEW[E01-US02-T02 CvView] --> SUM[E01-US02-T03 Summary UI]
  S --> G[E05-US03-T01 Request guard]
  S --> CT[E03-US01-T01 Contratos y errores]
  C --> DOCS[E03-US01-T02 Documentos de citas]
  CT --> UC[E03-US01-T03 AskQuestion]
  DOCS --> LLM[E03-US01-T04 AnthropicLlmGateway]
  UC --> RH[E03-US01-T05 /api/ask]
  G --> RH
  LLM --> RH
  S --> DB[E03-US03-T01 Drizzle + rate_limit_buckets] --> RL[E03-US03-T03 DrizzleRateLimiter] --> RH
  S --> CI[E05-US04-T01 ci.yml]
```

| Historia | Plan | Tareas |
| :--- | :--- | :--- |
| E-01 US-01 (#2) | [e01-us01-tasks.md](e01-us01-tasks.md) | 3 |
| E-01 US-02 (#3) | [e01-us02-tasks.md](e01-us02-tasks.md) | 4 |
| E-01 US-03 (#4) | [e01-us03-tasks.md](e01-us03-tasks.md) | 2 |
| E-01 US-04 (#5) | [e01-us04-tasks.md](e01-us04-tasks.md) | 2 |
| E-01 US-05 (#6) | [e01-us05-tasks.md](e01-us05-tasks.md) | 2 |
| E-01 US-06 (#7) | [e01-us06-tasks.md](e01-us06-tasks.md) | 1 |
| E-03 US-01 (#10) | [e03-us01-tasks.md](e03-us01-tasks.md) | 6 |
| E-03 US-02 (#11) | [e03-us02-tasks.md](e03-us02-tasks.md) | 2 |
| E-03 US-03 (#12) | [e03-us03-tasks.md](e03-us03-tasks.md) | 4 |
| E-05 US-03 (#18) | [e05-us03-tasks.md](e05-us03-tasks.md) | 3 |
| E-05 US-04 (#19) | [e05-us04-tasks.md](e05-us04-tasks.md) | 2 |

Las historias del domingo 20 (E-02, E-03 US-04, E-04, E-05 US-01/02/05) se descomponen al cerrar el sábado, sobre el código real.
