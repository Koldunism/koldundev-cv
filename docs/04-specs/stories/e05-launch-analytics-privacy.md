# Historias de Usuario — Épica E-05: Lanzamiento, analítica y privacidad

- **PRD de referencia:** `docs/01-discovery/PRD.md` (E-05, §5, §6, §7) · UX: `user-flows.md` §Privacidad · Arquitectura: ADR-001, ADR-003, ADR-006, ADR-007
- **Estado:** Implemented (2026-12-19, PRs #85–#92; repo público y producción en Vercel; decisiones A-0x confirmadas por el owner el 2026-12-19)

---

## US-01: Analítica sin cookies y sin PII
**Como** owner **quiero** medir si los entrevistadores usan las funcionalidades de prueba sin cookies ni datos personales **para** validar la *North Star* cumpliendo el RGPD sin banner.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** `NEXT_PUBLIC_POSTHOG_KEY` y `NEXT_PUBLIC_POSTHOG_HOST` (host UE) configurados, y el modo cookieless activado en el proyecto de PostHog
   - **When** un visitante navega y usa Ask
   - **Then**:
     - PostHog recibe `$pageview` y los eventos de las historias, con exactamente las propiedades del PRD §5.
     - `document.cookie` no contiene cookies de PostHog.
     - `localStorage` y `sessionStorage` no contienen claves `ph_*`.
2. **Caso de fallo (sin configuración):**
   - **Given** las variables de PostHog ausentes (desarrollo local o preview)
   - **When** se carga la página
   - **Then** PostHog no se inicializa, no se hacen peticiones a hosts externos y la UI funciona igual, sin errores en consola
3. **Caso de fallo (bloqueador de anuncios):**
   - **Given** un bloqueador que impide cargar o enviar a PostHog
   - **When** se usan las funcionalidades
   - **Then** no hay errores visibles ni en consola que rompan la UI; los eventos se pierden en silencio
4. **Sin PII:**
   - **Given** un test E2E que intercepta las peticiones a PostHog
   - **When** el visitante pregunta "My email is a@b.com, has he used NestJS?"
   - **Then** ninguna petición a PostHog contiene el texto de la pregunta, emails ni el texto de la descripción de puesto

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** N/A (cliente, sin recursos). Inicialización con `cookieless_mode: "always"` y `person_profiles: "never"`; prohibido llamar a `identify()` y `alias()` (regla de lint o test).
2. **Validación y Límites:** Wrapper tipado `track(event, props)` con una unión discriminada de los 7 eventos del PRD; TypeScript impide propiedades no declaradas. *Autocapture* desactivado y sin grabación de sesión.
3. **Estados de UI:** N/A (invisible). Error: escenarios 2 y 3.
4. **Concurrencia e Idempotencia:** Cada evento se emite una vez por acción del usuario (los tests de las historias lo verifican; ej. `view_mode_switched` no se emite si el modo no cambia).
5. **Datos y Borrado:** Retención según el plan gratuito de PostHog; sin identificadores persistentes de visitante.
6. **Telemetría PostHog:** Esta historia **es** la infraestructura de los 7 eventos: `view_mode_switched`, `chat_started`, `chat_answer_received`, `chat_rate_limited`, `job_fit_completed`, `build_artifact_opened` y `contact_clicked`.

---

## US-02: Aviso de privacidad
**Como** visitante **quiero** saber qué se registra cuando uso el sitio **para** decidir con información si uso Ask o Job Fit.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** el visitante abre `/privacy` (enlazado desde el pie de página y desde el aviso del AskPanel)
   - **When** carga
   - **Then** HTTP `200` con una página estática en el estilo del documento y las secciones `§1 What is collected`, `§2 Why`, `§3 Retention` y `§4 Contact to delete`. Contenido mínimo:
     - Analítica anónima sin cookies.
     - Preguntas de Ask guardadas como máximo 90 días, sin IP.
     - Descripciones de puesto nunca guardadas.
     - IP solo como hash diario para el límite de peticiones.
     - Proveedores: Vercel, Neon, Anthropic y PostHog (UE).
     - Contacto por email para borrar datos.
2. **Pie de página:**
   - **Given** cualquier página
   - **When** se renderiza el pie de página
   - **Then** contiene exactamente "Privacy: no cookies. Anonymous usage analytics. Questions asked to 'Ask this document' are kept up to 90 days; job descriptions are never stored. → Privacy notice"
3. **Coherencia:**
   - **Given** la configuración real (retención de `ask_questions`, `cookieless_mode`)
   - **When** un test compara las constantes de configuración con el texto del aviso
   - **Then** los valores (90 días, sin cookies) coinciden; si alguien cambia la retención en el código sin actualizar el aviso, el test falla

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Pública.
2. **Validación y Límites:** Texto en inglés, con los valores numéricos importados de las constantes del dominio (sin duplicarlos a mano).
3. **Estados de UI:** Vacío, Cargando y Error: N/A (estática; la 404 y los errores siguen E-01 US-06) | Éxito: escenario 1.
4. **Concurrencia e Idempotencia:** N/A.
5. **Datos y Borrado:** Describe el borrado: *hard delete* a los 90 días y borrado bajo solicitud por email (E-03 US-04).
6. **Telemetría PostHog:** `$pageview`.

---

## US-03: Endurecimiento HTTP (cabeceras y origen)
**Como** owner **quiero** cabeceras de seguridad estrictas y endpoints que solo acepten peticiones del propio sitio **para** reducir XSS, *clickjacking* y el uso de mis endpoints desde otras webs.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** cualquier respuesta HTML
   - **When** se inspeccionan las cabeceras
   - **Then** incluye:
     - `Content-Security-Policy` con `default-src 'self'`, `connect-src 'self' <host de ingesta de PostHog UE>`, `frame-ancestors 'none'`, `object-src 'none'` y `base-uri 'self'`.
     - `X-Content-Type-Options: nosniff`.
     - `Referrer-Policy: strict-origin-when-cross-origin`.
     - `Permissions-Policy` sin cámara, micrófono ni geolocalización.
2. **Fuentes autoalojadas:**
   - **Given** la página cargada
   - **When** se listan las peticiones de red
   - **Then** no hay peticiones a `fonts.googleapis.com` ni `fonts.gstatic.com`
3. **Caso de fallo (otro origen):**
   - **Given** un `POST /api/ask` o `/api/job-fit` con `Origin` distinto del sitio
   - **When** llega
   - **Then** HTTP `403 {code:"FORBIDDEN_ORIGIN"}` (cubierto también en E-03 y E-04)
4. **Caso de fallo (método o tipo):**
   - **Given** un `GET /api/ask`, o un `POST` con `Content-Type: text/plain`
   - **When** llega
   - **Then** HTTP `405` o `415` respectivamente, sin cuerpo con detalles internos

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Política global aplicada en la configuración de Next.js (cabeceras) y en los Route Handlers (origen, método y tipo).
2. **Validación y Límites:** La CSP no usa `unsafe-eval`. Si Next.js requiere scripts en línea, se usan *nonces* (o `unsafe-inline` solo en `style-src`, justificado en el PR).
3. **Estados de UI:** N/A.
4. **Concurrencia e Idempotencia:** N/A.
5. **Datos y Borrado:** N/A.
6. **Telemetría PostHog:** Ninguna.

---

## US-04: Pipeline de CI que es compuerta y único camino a producción
**Como** owner **quiero** que nada llegue a producción sin pasar tipos, lint, tests, build, Lighthouse y escaneo de secretos **para** que la calidad que muestra el sitio sea real y verificable.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** un push a `main`
   - **When** se ejecuta el workflow `ci.yml`
   - **Then**:
     - Corren en orden `pnpm typecheck` → `pnpm lint` → `pnpm test --coverage` → `pnpm build` → Lighthouse sobre el build local → escaneo de secretos → generar `build-metrics.json` → build y deploy de producción a Vercel con la CLI.
     - El job termina en verde y la URL de producción sirve el commit nuevo.
2. **Caso de fallo (cualquier compuerta):**
   - **Given** un test en rojo, Lighthouse < 95 en alguna categoría o un hallazgo del escaneo de secretos
   - **When** se ejecuta el workflow
   - **Then** se detiene en esa etapa con exit code ≠ 0, **no** se despliega y producción sigue sirviendo el deploy anterior
3. **Pull Requests:**
   - **Given** un PR contra `main`
   - **When** se ejecuta el workflow
   - **Then** corren todas las compuertas salvo el deploy de producción. Las evals con el modelo real (que cuestan dinero) **no** se ejecutan en PR: se usan dobles del `LlmGateway`
4. **Evals:**
   - **Given** un push a `main` o una ejecución manual (`workflow_dispatch`)
   - **When** corre el job `evals`
   - **Then** ejecuta `evals/ask-adversarial.jsonl` y `evals/job-fit-set.jsonl` con el modelo real; si alguno baja del 100%, bloquea el deploy

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Secretos solo en GitHub Actions (`VERCEL_TOKEN`, `ANTHROPIC_API_KEY` para evals) y en Vercel (secretos de runtime). Deploy automático de la integración Git de Vercel **desactivado** para producción (paso manual del owner).
2. **Validación y Límites:** Node 22 LTS en CI. `fetch-depth: 0` (necesario para E-02 US-01). `concurrency: production` con `cancel-in-progress`. Tiempo objetivo < 10 min.
3. **Estados de UI:** N/A (la UI refleja el resultado en E-02 US-02).
4. **Concurrencia e Idempotencia:** Volver a ejecutar el mismo commit es idempotente (mismo artefacto). Dos pushes seguidos: solo despliega el último.
5. **Datos y Borrado:** Las migraciones de base de datos se aplican en un paso del pipeline **antes** del deploy, usando `DIRECT_URL` (`/db-modeler` define el paso), y deben ser compatibles hacia atrás (zero-downtime).
6. **Telemetría PostHog:** Ninguna (las métricas del pipeline van a `build-metrics.json`).

---

## US-05: Publicar el repositorio de forma segura
**Como** owner **quiero** pasar `Koldunism/koldundev-cv` a público solo cuando esté verificado que no expone secretos ni datos privados **para** que "How this was built" enlace a un proceso auditable sin riesgos.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** `/sec-shield` sin hallazgos en el escaneo de secretos de **todo el historial de git**, `source/` nunca commiteado (`git log --all -- source/` vacío) y la revisión de contenido aprobada por el owner
   - **When** el owner confirma explícitamente el cambio de visibilidad
   - **Then** se ejecuta `gh repo edit Koldunism/koldundev-cv --visibility public --accept-visibility-change-consequences` y los enlaces de E-02 resuelven con HTTP `200` para un visitante anónimo
2. **Caso de fallo (secreto en el historial):**
   - **Given** el escaneo detecta un secreto en un commit antiguo
   - **When** se evalúa la publicación
   - **Then** se **bloquea**: primero se **rota** el secreto en su proveedor y después se decide, con confirmación explícita del owner, si reescribir el historial. Nunca se publica con el hallazgo abierto
3. **Caso de fallo (PII en docs):**
   - **Given** un documento en `docs/` con el teléfono o el email personal en texto
   - **When** se revisa el contenido
   - **Then** se bloquea hasta eliminarlo (el email solo debe aparecer donde el owner lo aprobó, A-03)

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Acción irreversible en la práctica (el contenido público puede quedar cacheado o indexado): **confirmación explícita del owner en el momento**, nunca automática.
2. **Validación y Límites:** Checklist previo: escaneo de secretos del historial, `.gitignore` con `source/` y `.env*`, sin `CLAUDE.local.md` ni `.claude/settings.local.json` versionados, y los docs revisados.
3. **Estados de UI:** N/A.
4. **Concurrencia e Idempotencia:** Ejecutar el comando con el repo ya público no cambia nada.
5. **Datos y Borrado:** Pasar de nuevo a privado no retira copias ya cacheadas por terceros: hay que asumirlo antes de publicar.
6. **Telemetría PostHog:** Ninguna.

---

## Decisiones confirmadas por el owner (2026-12-19)
| ID | Pregunta | Decisión (propuesta aceptada) |
| :--- | :--- | :--- |
| **A-08** | Los documentos de `docs/` mencionan datos tuyos (email, hechos del CV) y decisiones de diseño. Al hacerlos públicos, ¿hay algo que prefieras **no** exponer (ej. la lista de hallazgos sobre tu suite, el análisis de competidores)? | Publicar todo tal cual (es la evidencia del proceso), excepto: el email solo en la web (A-03), nunca el teléfono y nunca `source/`. Los hallazgos de la suite son un buen material de "lo que aprendí" |
