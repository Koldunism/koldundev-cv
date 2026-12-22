# PRD — koldundev-cv (v1 MVP)

- **Fecha:** 2026-12-19
- **Fuente:** `idea-brief.md` + `market-research.md` + decisiones de alcance aprobadas por Juan Gabriel el 2026-12-19
- **Presupuesto inicial de infraestructura:** ≤ 10 USD/mes, todo de la API de Claude con tope de gasto en la consola de Anthropic. Hosting, base de datos (Neon Free) y analítica (PostHog Free) a 0 USD. Hosting elegido por el usuario: **Vercel (plan Hobby, uso personal no comercial)**; queda pendiente de formalizar en ADR (`/arch-blueprint`), porque contradice el default Cloudflare de la suite.

## 1. Objetivo de la v1
Validar, dentro del apetito de **un fin de semana (19–20 dic 2026)**, que una web-CV en inglés que **demuestra** en vez de afirmar (IA con fuente de verdad estricta, encaje honesto con el puesto y proceso de ingeniería verificable) se usa de verdad en los procesos de selección activos de Juan Gabriel.

**Hipótesis:** si comparte el enlace en al menos 3 procesos activos, al menos 1 entrevistador interactúa con una funcionalidad de prueba ("Ask my CV", "Job Fit" o un documento de "How this was built") en un plazo de 14 días desde el lanzamiento.

## 2. Roles y Permisos Mínimos (RBAC)
| Rol | Puede hacer | No puede hacer |
| :--- | :--- | :--- |
| `anonymous` (entrevistador o visitante) | Ver el CV en ambas vistas, usar "Ask my CV" y "Job Fit" dentro de los límites de uso, abrir documentos de "How this was built", imprimir la página como CV y abrir enlaces de contacto. | Ver preguntas o datos de otros visitantes; superar los límites de peticiones; cambiar el contenido; ver el teléfono. |
| `owner` (Juan Gabriel, **fuera de la app**) | Editar el contenido en la fuente de datos única desde el repo (commit y deploy); consultar el log de preguntas en Neon con un script CLI o la consola de Neon. | — (no existe login ni panel de administración en v1). |

> No existe el rol `user` autenticado: la v1 no tiene cuentas (no-go). Por eso **Better Auth no aplica** en esta versión.

## 3. Alcance MVP — Épicas Priorizadas
| ID | Épica | Prioridad | Trazabilidad (Dolor / Brecha) | Entrega |
| :--- | :--- | :--- | :--- | :--- |
| E-01 | **CV Core**: fuente de datos única tipada (perfil, experiencia, formación, skills, disponibilidad) renderizada en la vista **"30-second view"** (titular, 3 logros, stack, disponibilidad) y **"Deep dive"** (completa), más un **widget de disponibilidad horaria** (hora en Barcelona y horas compartidas con la zona del visitante) y contacto (email y LinkedIn, sin teléfono). **La web es el CV: no hay botón de descarga de PDF** (decisión del owner del 2026-12-19; el `Resume 2026` antiguo tiene datos desactualizados). | P0 | Dolor §1 idea-brief (no hay nada público que enseñar) · Riesgo "web mediocre penaliza" (market §3) · Brecha #4 (posicionamiento "verify, don't trust") | Sábado |
| E-02 | **How this was built**: línea de tiempo de las fases de la suite con enlace a cada documento (idea-brief, market-research, PRD, ADRs, historias) en el repo público, más **métricas reales generadas en build y CI** (commits, tests en verde, cobertura, Lighthouse, resultado de `sec-shield`), sin cifras escritas a mano. | P0 | Brecha #1 (el proceso como prueba) · Supuesto fatal #5 (exposición revisada) | Sábado (línea de tiempo) / Domingo (métricas de CI) |
| E-03 | **Ask my CV**: chat que responde **solo** con la fuente de datos de E-01, **cita la sección** en la que se basa, rechaza explícitamente lo que está fuera de alcance, resiste *prompt injection* y aplica límite de peticiones y tope de coste. Las preguntas se guardan en Neon (sin IP en claro, retención limitada). | P0 | Dolor §1 · Brecha #2 (guardrails como seniority) · Brecha #3 (saber qué preguntan) · Supuestos fatales #1 y #2 | Domingo |
| E-04 | **Job Fit**: el visitante pega la descripción del puesto y recibe una tabla requisito → evidencia (con cita) / **carencia honesta**. Reutiliza los guardrails de E-03. El texto de la descripción **no se guarda**. | P1 | Brecha #1 y #4 (ayuda al *hiring manager* con su propio puesto; la honestidad da credibilidad) · Supuesto fatal #1 | Domingo |
| E-05 | **Lanzamiento, analítica y privacidad**: deploy en producción, PostHog (eventos de §5, sin PII), aviso de privacidad breve, repo `koldundev-cv` pasado a **público** tras revisión de contenido y `sec-shield`. | P0 | Supuestos fatales #4 y #5 · Riesgo RGPD (market §3) · Métrica de éxito del idea-brief | Sábado (deploy inicial) / Domingo (repo público) |

**Plan de recorte si no alcanza el fin de semana** (en este orden): 1) métricas de CI de E-02 (queda solo la línea de tiempo); 2) E-04 Job Fit completo; 3) E-03 se publica después sin bloquear la web.

## 4. Fuera de Alcance (Post-MVP / No-gos)
**Post-MVP (siguiente iteración):**
- Case studies de UBIX y Santander con diagramas sin datos confidenciales y métricas reales aportadas por Juan Gabriel.
- Página pública de evals con la batería adversarial de "Ask my CV" y sus resultados.

**No-gos v1:**
- Blog, CMS o panel de administración (el owner edita el repo y consulta los logs por CLI).
- Login o cuentas de visitantes (y por tanto Better Auth).
- Varios idiomas: solo inglés.
- Generar el PDF desde la web y enlazar el PDF antiguo (`Resume 2026` está desactualizado). Solo se ofrece la impresión limpia de la página (`@media print`).
- Memoria del chat entre sesiones, voz o subida de archivos.
- RAG o base de datos vectorial (el CV cabe entero en el contexto).
- 3D, animaciones pesadas, *gamificación*, terminal o ⌘K como navegación principal, gráfico de contribuciones de GitHub.
- Teléfono publicado y cualquier dato confidencial de UBIX o Santander.
- Guardar el texto de las descripciones de puesto pegadas en Job Fit.

## 5. Métricas y Taxonomía de Eventos (PostHog)
- **North Star:** **Sesiones de evaluación con interacción por semana**: sesiones con al menos un `chat_answer_received`, `job_fit_completed` o `build_artifact_opened`. Objetivo: ≥ 1 en los 14 días posteriores al lanzamiento.
- **Guardrails:**
  - **Fidelidad:** 100% de la batería adversarial y fuera de alcance de "Ask my CV" y "Job Fit" superada en CI (0 respuestas inventadas).
  - **Coste:** gasto de la API de Claude ≤ 10 USD/mes (tope fijado en la consola).
  - **Errores de IA:** < 2% de respuestas con error (excluyendo `chat_rate_limited`).
  - **Rendimiento:** LCP < 2.5 s (p75, móvil).

| Evento (`objeto_verbo`) | Cuándo se dispara | Propiedades mínimas (sin PII) |
| :--- | :--- | :--- |
| `view_mode_switched` | El visitante cambia entre "30-second view" y "Deep dive" | `to_mode` (`summary`\|`deep`) |
| `chat_started` | Primera pregunta de la sesión en "Ask my CV" | `entry_point` (`hero`\|`floating`\|`suggested_question`\|`job_fit`) |
| `chat_answer_received` | El servidor completa una respuesta | `latency_ms`, `citations_count`, `refused` (bool), `turn_index` |
| `chat_rate_limited` | Una petición de chat o de Job Fit es rechazada por límite | `feature` (`chat`\|`job_fit`) |
| `job_fit_completed` | Job Fit devuelve el análisis | `requirements_count`, `matched_count` (requisitos con evidencia: `match` + `partial`), `gap_count`, `latency_ms` |
| `build_artifact_opened` | Clic en un documento o métrica de "How this was built" | `artifact` (`idea_brief`\|`market_research`\|`prd`\|`ux`\|`system_design`\|`adr`\|`stories`\|`tasks`\|`release`\|`ci_run`\|`repo`\|`suite`) |
| `contact_clicked` | Clic en email o LinkedIn | `channel` (`email`\|`linkedin`) |

> El **texto** de las preguntas nunca va a PostHog: solo se guarda en Neon (ver Privacidad). El texto de las descripciones de puesto no se guarda en ningún sitio.

## 6. Requisitos No Funcionales (Medibles)
- **Rendimiento:**
  - LCP < 2.5 s y CLS < 0.05 en p75 móvil; Lighthouse ≥ 95 en Performance, Accessibility, Best Practices y SEO en la home.
  - Contenido del CV renderizado sin depender de JavaScript del cliente.
  - IA: primer token visible en p95 < 3 s; respuesta completa de Job Fit en p95 < 15 s.
  - Endpoints sin LLM: p95 < 300 ms.
- **Seguridad:**
  - Validación Zod en toda frontera: pregunta ≤ 500 caracteres, descripción de puesto ≤ 6 000 caracteres.
  - Límite de peticiones por IP (hash): 10 preguntas cada 10 min y 3 Job Fit por hora, más un tope global diario de peticiones al LLM.
  - `max_tokens` acotado por endpoint.
  - La API key de Anthropic solo en el servidor (nunca en el bundle del cliente ni en props de Client Components).
  - El system prompt fija la fuente de verdad y la política de negativa; el contenido del visitante se trata como datos, nunca como instrucciones.
  - Cabeceras de seguridad (CSP, `X-Content-Type-Options`, `Referrer-Policy`).
  - 0 secretos en el repo, verificado por `sec-shield` antes de hacerlo público.
  - Anti-IDOR: no aplica (no hay recursos por usuario); ningún endpoint expone los logs.
- **Privacidad (RGPD, owner residente en la UE):**
  - PostHog sin cookies ni identificadores persistentes y sin PII (a verificar en `/arch-blueprint` con la documentación vigente).
  - IP solo como hash con sal rotada.
  - Preguntas del chat guardadas como máximo 90 días.
  - Aviso de privacidad breve enlazado desde el chat y el pie de página.
  - El chat avisa de no introducir datos personales.
- **Accesibilidad:** WCAG 2.2 AA (contraste, foco visible, navegación por teclado completa, `prefers-reduced-motion` respetado).
- **Mantenibilidad:** una única fuente de datos del CV; web, "Ask my CV" y "Job Fit" leen de ella (0 duplicación de contenido).

## 7. Criterios de Lanzamiento (*Definition of Launch*)
- [x] Contenido revisado y aprobado por Juan Gabriel (hechos confirmados en `AGENTS.md` §4), con sus correcciones: título "Software & Product Engineer · AI-first", 7+ años, UTN no completada, inglés C1, máster en curso hasta 03/2027, sin AWS certificado, solapamientos explicados y sin teléfono.
- [x] Todas las épicas P0 con tests en verde (Vitest + Playwright) y auditadas por `/code-auditor` y `/sec-shield` (el job de seguridad del CI corre audit, Semgrep CE, Trivy y AgentShield en cada PR).
- [x] Batería adversarial de "Ask my CV" (y de Job Fit si se lanza) al 100% en CI (Ask 34/34 y Job Fit 12/12 tras el merge de E04).
- [x] Lighthouse ≥ 95 en las 4 categorías (compuerta del CI sobre el build de producción).
- [x] Tope de gasto mensual configurado en la consola de Anthropic (verificado por Juan Gabriel el 2026-12-22).
- [x] Despliegue verificado en producción con PostHog recibiendo los eventos de §5 (owner, 2026-12-22: proyecto PostHog Cloud UE con seguimiento sin cookies; llegaron los eventos de vista, Ask, Job Fit, contacto y artefactos).
- [x] Repo `Koldunism/koldundev-cv` pasado a público tras el escaneo de secretos y la revisión de `source/` y del historial de git.
