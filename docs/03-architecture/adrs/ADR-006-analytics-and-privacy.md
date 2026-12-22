# ADR-006: Analítica con PostHog sin cookies y privacidad por diseño

- **Fecha:** 2026-12-19
- **Estado:** Aceptado

## 1. Contexto
- El PRD §5 define 7 eventos `objeto_verbo` y la métrica *North Star* (eran 8; `resume_downloaded` se eliminó al quitar la descarga del PDF el 2026-12-19).
- El owner reside en la UE (RGPD) y el PRD prohíbe banners de cookies innecesarios y PII en analítica.
- Verificado con Context7 en la documentación de PostHog (2026-12-19): `cookieless_mode: "always"` no guarda nada en cookies ni en local/session storage y no requiere banner (si nada más usa cookies). Además, **hay que activar el modo cookieless en la configuración del proyecto de PostHog, o los eventos se descartan**. Con `person_profiles: "never"`, `identify()` no hace nada.

## 2. Decisión
- **`posthog-js` en el cliente**, inicializado con `cookieless_mode: "always"`, `person_profiles: "never"` y el host de ingesta de la **región UE** de PostHog Cloud.
- **Sin `identify()` ni `alias()`.** Sin grabación de sesión ni *autocapture* de inputs (`autocapture` limitado o desactivado). Solo los 7 eventos del PRD, más `$pageview`.
- **Todos los eventos se disparan en el cliente** cuando la UI recibe el resultado. El servidor devuelve en el evento `done` (Ask) o en la respuesta (Job Fit) los metadatos necesarios (`latency_ms`, `citations_count`, `refused`, contadores) para que el cliente los emita **sin texto del usuario**. Así no hace falta `posthog-node` en el servidor (una dependencia y un secreto menos).
- **Paso manual del owner:** activar el modo cookieless en la configuración del proyecto de PostHog y crear el proyecto en la región UE.
- **Aviso de privacidad** en `/privacy` y en el pie de página, con el copy de `user-flows.md` §Privacidad.

| Evento | Capa | Propiedades (sin PII) |
| :--- | :--- | :--- |
| `view_mode_switched` | Cliente | `to_mode` |
| `chat_started` | Cliente | `entry_point` (`hero`\|`floating`\|`suggested_question`\|`job_fit`) |
| `chat_answer_received` | Cliente (con metadatos del evento `done`) | `latency_ms`, `citations_count`, `refused`, `turn_index` |
| `chat_rate_limited` | Cliente (al recibir 429) | `feature` |
| `job_fit_completed` | Cliente (con metadatos de la respuesta) | `requirements_count`, `matched_count` (requisitos con evidencia: `match` + `partial`), `gap_count`, `latency_ms` |
| `build_artifact_opened` | Cliente | `artifact` (`idea_brief`, `market_research`, `prd`, `ux`, `system_design`, `adr`, `stories`, `tasks`, `release`, `ci_run`, `repo`, `suite`; valores ampliados el 2026-12-21, E02 D-06) |
| `contact_clicked` | Cliente | `channel` |

## 3. Alternativas Evaluadas
| Opción | Ventajas | Desventajas / Riesgos |
| :--- | :--- | :--- |
| **PostHog sin cookies, eventos en el cliente (elegida)** | Sin banner; sin PII; plan gratuito; encaja con la taxonomía del PRD | Menos precisión en usuarios únicos (hash en el servidor de PostHog); los bloqueadores de anuncios pierden eventos (aceptable: métrica orientativa) |
| PostHog con cookies + banner de consentimiento | Datos más ricos | Fricción visual en la primera vista (penaliza E-01); se pierde la mayoría de los eventos por rechazos |
| Eventos en el servidor con `posthog-node` | Inmune a bloqueadores | Una dependencia más y la tentación de enviar texto del usuario; innecesario para la *North Star* |

## 4. Consecuencias y Plan de Salida
- **Positivas:** cumplimiento RGPD sin banner; la CSP solo necesita el host de ingesta UE en `connect-src`.
- **Trade-offs aceptados:** métricas incompletas por bloqueadores.
- **Condición de revisión:** si `/prod-triage` detecta una pérdida de eventos > 50% (comparando el log de Neon con `chat_answer_received`) → evaluar un *reverse proxy* de ingesta bajo el mismo dominio.
