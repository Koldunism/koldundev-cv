# ADR-002: Contenido del CV versionado en el repo; Neon PostgreSQL + Drizzle solo para el log y el límite de peticiones

- **Fecha:** 2026-12-19
- **Estado:** Aceptado

## 1. Contexto
Hay dos tipos de dato con ciclos de vida opuestos:
1. **Contenido del CV** (perfil, experiencia, formación, skills, disponibilidad): lo edita solo el owner, cambia poco, debe ser la **fuente de verdad única** para la web, "Ask my CV" y Job Fit (NFR de mantenibilidad) y necesita historial auditable (parte de "How this was built").
2. **Datos operativos** escritos por visitantes anónimos: el log de preguntas (retención de 90 días, PRD §6) y los contadores del límite de peticiones.

## 2. Decisión
- **Contenido del CV → archivo tipado en el repo** (`src/modules/profile/content/cv.ts`, o un JSON importado), validado con un **schema Zod en build**: si falta un campo obligatorio, el build falla. Cada sección e ítem tiene un `id` estable (ej. `exp-ubix`, `exp-santander`), que se usa como ancla (`#exp-ubix`), como `CitationChip` y como identificador de evidencia en la IA. **No va en la base de datos.**
- **Datos operativos → Neon PostgreSQL (Free) + Drizzle ORM**, con un driver compatible con serverless (driver HTTP de Neon; la versión y la API exactas se verifican con Context7 en `/db-modeler`). Tablas:
  - `ask_questions`: `id`, `created_at`, `question` (texto, máx. 500), `refused`, `citations_count`, `latency_ms`, `model`. **Sin IP ni identificador del visitante.**
  - `rate_limit_buckets`: `key` (PK: `scope:ipHash:window` o `global:YYYY-MM-DD`), `count`, `expires_at`.
- **Retención de 90 días:** se purga de forma oportunista en cada inserción (`DELETE … WHERE created_at < now() - interval '90 days'`, indexado), sin cron.
- **Job Fit no persiste el texto de la descripción de puesto** (PRD no-go); solo emite métricas agregadas a PostHog.
- **Better Auth:** no aplica (no hay cuentas, PRD §2).
- **MongoDB:** descartado (sin documentos polimórficos ni requisito que lo justifique).

## 3. Alternativas Evaluadas
| Opción | Ventajas | Desventajas / Riesgos |
| :--- | :--- | :--- |
| **Contenido en el repo + Neon para operativos (elegida)** | Fuente única versionada, con revisión en PR y auditable en público; build determinista; la base de datos queda fuera del camino crítico de la web (si Neon cae, el CV sigue visible) | Editar el CV exige un commit (aceptable: owner técnico, sin CMS por no-go) |
| Todo el contenido en Neon | Edición sin deploy | Necesitaría un panel de administración o scripts (no-go); el CV dependería de la base de datos en runtime; se pierde el historial público |
| Redis gestionado (ej. Upstash) para el límite de peticiones | Contadores atómicos con TTL nativo | Un proveedor y un secreto más para dos contadores; Postgres con `INSERT … ON CONFLICT DO UPDATE` basta para el volumen esperado |
| Sin base de datos (límite de peticiones en memoria) | Cero infraestructura | Las funciones serverless no comparten memoria: el límite sería ineficaz y el log imposible (rompe la Brecha #3) |

## 4. Consecuencias y Plan de Salida
- **Positivas:** la web nunca depende de la base de datos; esquema mínimo (2 tablas); privacidad por diseño (sin IP en el log).
- **Residencia de datos (añadido 2026-12-21):** el proyecto de Neon está en AWS us-east-1 (N. Virginia, EE. UU.), la región elegida al crearlo. El aviso de privacidad lo declara (`PROCESSORS`). Las preguntas de visitantes de la UE se guardan, por lo tanto, en EE. UU. (hasta 90 días, sin IP en claro).
- **Trade-offs aceptados:** cada pregunta añade 1–2 viajes a Neon (límite de peticiones + log); el log se escribe **después** de responder, para no sumar latencia al primer token.
- **Condición de revisión:** si los contadores en Postgres añaden más de 100 ms al p95 de `/api/ask`, o si se necesita editar el CV sin deploy → reevaluar Redis o un CMS (Post-MVP).
