# Historias de Usuario — Épica E-01: CV Core

- **PRD de referencia:** `docs/01-discovery/PRD.md` (E-01) · UX: `user-flows.md` §F1, §F5 · Diseño: `DESIGN.md` · Arquitectura: `system-design.md` §2, ADR-001, ADR-002
- **Estado:** Implemented (2026-12-19, en producción; decisiones A-0x confirmadas por el owner el 2026-12-19)

> **Regla común de autorización en E-01:** todo el contenido es público y de solo lectura. No hay rutas privadas ni mutaciones: no existe IDOR posible porque no hay recursos por usuario (ADR-003). Por eso los escenarios anti-IDOR de la plantilla no aplican y se reemplazan por escenarios de "dato que nunca debe exponerse".

---

## US-01: Fuente de verdad única y validada del CV
**Como** owner **quiero** que todo el contenido del CV viva en un único archivo tipado y validado en build **para** que la web, Ask y Job Fit nunca muestren datos distintos ni desactualizados.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** `src/modules/profile/content/cv.ts` cumple el schema `CvContent`
   - **When** se ejecuta `pnpm build`
   - **Then** el build termina con exit code `0` y cada sección o ítem expone un `id` único en kebab-case (ej. `exp-ubix`, `exp-santander`, `edu-utn`)
2. **Caso de fallo / validación (campo obligatorio ausente):**
   - **Given** al contenido le falta `role` o `experience` está vacío
   - **When** se ejecuta `pnpm build`
   - **Then** el build falla con exit code ≠ 0 y el mensaje de Zod indica la ruta exacta del campo (ej. `experience: Array must contain at least 1 element(s)`)
3. **Caso de fallo (ids duplicados):**
   - **Given** dos ítems con `id: "exp-ubix"`
   - **When** se ejecuta `pnpm build`
   - **Then** el build falla con `Duplicate section id: exp-ubix`
4. **Dato que nunca debe exponerse:**
   - **Given** el contenido del CV
   - **When** un test recorre el objeto `CvContent` completo
   - **Then** no existe ningún campo `phone` ni ningún string que coincida con `/\+?\d(?:[\s.\-()]*\d){8,}/`, y el test falla si aparece

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Solo el owner edita, mediante commit en el repo (el pipeline de ADR-007 es la única vía a producción). No hay endpoint de escritura.
2. **Validación y Límites:**
   - `name` 1–80 caracteres.
   - `role` 1–80.
   - `summary` 1–400.
   - `experience` 1–10 ítems, cada uno con `id`, `company` (1–80), `title` (1–80), `start` (`YYYY-MM`), `end` (`YYYY-MM` o `null` = Present), `location` (1–80), `bullets` (1–8, cada uno 1–220) y `tech` (0–15).
   - `education` 1–6.
   - `skills` por grupo, 1–20 ítems.
   - `impactStats` exactamente 4.
   - `highlights` exactamente 3.
   - `availability` (texto 1–120).
   - `languages` (ej. `{ name: "English", level: "C1" }`).
   - `id` con regex `^[a-z0-9]+(-[a-z0-9]+)*$`.
   - Texto plano: sin HTML (Zod rechaza `<` y `>`).
3. **Estados de UI:** Vacío: una sección opcional sin datos (ej. `certifications: []`) no se renderiza y no deja encabezado huérfano | Cargando: N/A (generado en build) | Error: el build falla (nunca llega a producción) | Éxito: HTML estático con todos los datos.
4. **Concurrencia e Idempotencia:** N/A en runtime. El build es determinista: el mismo contenido produce el mismo HTML (test de snapshot del objeto serializado).
5. **Datos y Borrado:** Historial en git. Borrar un ítem elimina su ancla; los enlaces antiguos a `#exp-x` caen al inicio del documento sin error (comportamiento del navegador).
6. **Telemetría PostHog:** Ninguna (historia de build).

---

## US-02: Vista "30-second view" (por defecto)
**Como** *hiring manager* con poco tiempo **quiero** ver en una sola pantalla quién es, qué logró y su disponibilidad **para** decidir en menos de 30 s si encaja y qué preguntarle.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** un visitante abre `/` (sin `?view` o con `?view=summary`)
   - **When** la página carga
   - **Then** ve, en este orden:
     - DocMeta: `DOC JGP-CV · rev {YYYY.MM}`, `Barcelona · UTC+1` y `● Open to remote (worldwide) or hybrid in Barcelona`.
     - `h1` "Juan Gabriel Palermo".
     - El rol "Software & Product Engineer, AI-first."
     - El resumen de ≤ 3 líneas.
     - ImpactStats (4 celdas).
     - Los 3 highlights, cada uno con su referencia `[n]` a la sección que lo respalda.
     - El stack principal.
     - El TimezoneWidget.
     - Los CTAs "Ask this document", "Check fit with your role", "Email" y "LinkedIn".
   - Y la respuesta es HTML estático (HTTP `200`, sin depender de JS para el contenido)
2. **Caso de fallo / validación (parámetro inválido):**
   - **Given** un visitante abre `/?view=foo`
   - **When** la página carga
   - **Then** se muestra la vista `summary` y la URL se normaliza a `/` sin recargar (HTTP `200`, sin error visible)
3. **Caso de fallo (JS deshabilitado o con error):**
   - **Given** JavaScript deshabilitado
   - **When** el visitante abre `/`
   - **Then** todo el contenido del CV es legible; los CTAs "Ask this document" y "Check fit with your role" no aparecen y en su lugar se lee "Interactive features need JavaScript. The full CV is below."
4. **Dato que nunca debe exponerse:**
   - **Given** el HTML de `/`
   - **When** el test E2E lo inspecciona
   - **Then** no contiene el número de teléfono ni la cadena `Resume 2026`

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Pública y de solo lectura (ver regla común).
2. **Validación y Límites:**
   - `view` ∈ {`summary`, `deep`}; cualquier otro valor → `summary`.
   - ImpactStats: la cifra es un string de 1–4 caracteres y la leyenda 1–80.
   - En 375 px las cifras no bajan de 48 px y forman una cuadrícula 2×2.
3. **Estados de UI:** Vacío: N/A (contenido obligatorio por schema) | Cargando: N/A; las fuentes usan fallback ajustado, con CLS < 0.05 | Error: ver escenario 3 y US-06 | Éxito: escenario 1.
4. **Concurrencia e Idempotencia:** N/A (lectura estática).
5. **Datos y Borrado:** N/A.
6. **Telemetría PostHog:** `$pageview` automático. Los CTAs disparan los eventos de sus propias historias (E-03 `chat_started`, E-04, `contact_clicked` en US-05).

---

## US-03: Vista "Deep dive" y toggle sincronizado con la URL
**Como** entrevistador técnico **quiero** pasar a la versión completa del CV y compartir el enlace a esa vista **para** revisar el detalle de cada experiencia antes de la entrevista.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** el visitante está en la vista `summary`
   - **When** pulsa "Deep dive" en el ViewToggle
   - **Then**:
     - Se muestran, sin recargar la página, todas las experiencias con sus bullets y su línea de tecnologías, la formación, los idiomas y las skills completas, con secciones numeradas `§1…§n`.
     - La URL pasa a `?view=deep` (`history.replaceState`).
     - El botón queda con `aria-pressed="true"`.
2. **Enlace directo:**
   - **Given** un enlace `/?view=deep#exp-santander`
   - **When** se abre
   - **Then** se muestra la vista `deep` con scroll a la sección `exp-santander`, que queda resaltada con `bg-subtle` durante 2 s (sin animación si `prefers-reduced-motion: reduce`)
3. **Caso de fallo (ancla inexistente):**
   - **Given** `/?view=deep#exp-no-existe`
   - **When** se abre
   - **Then** se muestra la vista `deep` desde el inicio, sin error ni resaltado
4. **Teclado:**
   - **Given** foco en el ViewToggle
   - **When** el visitante usa `Tab` y `Enter`/`Space`
   - **Then** puede cambiar de vista y el foco visible tiene un anillo de 2 px `accent-primary`

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Pública (regla común).
2. **Validación y Límites:** Solo los valores `summary` y `deep`. Las anclas deben coincidir con los `id` de US-01. Los textos largos (bullet ≈ 190 caracteres, "Santander Tecnología Argentina") se ajustan en varias líneas sin desbordar en 375 px.
3. **Estados de UI:** Vacío: N/A | Cargando: N/A (ambas vistas en el HTML estático; el toggle solo cambia la visibilidad, sin fetch) | Error: escenario 3 | Éxito: escenario 1.
4. **Concurrencia e Idempotencia:** Pulsar la opción ya seleccionada no hace nada ni emite evento. Varios clics alternos en menos de 300 ms dejan el estado final igual al último clic.
5. **Datos y Borrado:** N/A.
6. **Telemetría PostHog:** `view_mode_switched { to_mode: "summary" | "deep" }`, solo cuando el modo cambia de verdad.

---

## US-04: Widget de disponibilidad horaria
**Como** *hiring manager* de una empresa remota **quiero** ver cuántas horas laborables coincido con Juan Gabriel **para** evaluar el encaje de zona horaria sin hacer cuentas.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path:**
   - **Given** un visitante con zona horaria `America/New_York` a las 09:00 locales de un martes
   - **When** el widget se hidrata
   - **Then** muestra "Barcelona 15:00 (UTC+1) · Your time 09:00 · ~3h of overlapping work hours", calculado sobre una jornada laboral de 09:00–18:00 en ambas zonas y con las horas DST correctas de `Europe/Madrid`
2. **Misma zona:**
   - **Given** un visitante en `Europe/Madrid`
   - **When** se hidrata
   - **Then** muestra "Barcelona 15:00 (UTC+1) · Same timezone"
3. **Caso de fallo (zona no detectable):**
   - **Given** `Intl.DateTimeFormat().resolvedOptions().timeZone` no está disponible o lanza un error
   - **When** se hidrata
   - **Then** muestra solo "Barcelona 15:00 (UTC+1)", sin texto de error
4. **Sin JS / en build:**
   - **Given** el HTML estático
   - **When** se inspecciona antes de hidratar
   - **Then** contiene solo "Barcelona" (sin hora ni offset: un UTC+1 congelado en el build sería falso en verano), en un contenedor de alto reservado (sin cambio de layout al hidratar)

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Pública (regla común). La zona horaria del visitante nunca sale del navegador.
2. **Validación y Límites:**
   - El solape es un entero entre 0 y 9 horas.
   - Si el solape es 0, el texto es "No overlapping work hours (async-friendly)".
   - El cálculo de UTC+1 / UTC+2 usa `Europe/Madrid` (nunca un offset fijo).
   - Función pura con tests unitarios para EST, PST, IST, JST, UTC y el cambio de horario de marzo y octubre.
3. **Estados de UI:** Vacío: escenario 4 | Cargando: escenario 4 (alto fijo) | Error: escenario 3 | Éxito: escenarios 1 y 2. La hora se actualiza cada 60 s.
4. **Concurrencia e Idempotencia:** N/A (cálculo local).
5. **Datos y Borrado:** No se guarda nada (ni cookies ni storage).
6. **Telemetría PostHog:** Ninguna (no se envía la zona horaria del visitante: minimización de datos).

---

## US-05: Contacto, pie de página e impresión
**Como** entrevistador **quiero** contactar a Juan Gabriel por email o LinkedIn, e imprimir el documento si lo necesito **para** avanzar el proceso sin buscar sus datos en otro sitio.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path (email):**
   - **Given** el visitante pulsa "Email"
   - **When** se ejecuta la acción
   - **Then** se abre `mailto:` con el asunto "Your CV — let's talk"
2. **Copiar email:**
   - **Given** el visitante pulsa "Copy email"
   - **When** el portapapeles acepta la escritura
   - **Then** el botón muestra "Copied ✓" durante 2 s con `role="status"`
3. **Caso de fallo (portapapeles denegado):**
   - **Given** `navigator.clipboard.writeText` rechaza la escritura
   - **When** se pulsa "Copy email"
   - **Then** se muestra "Couldn't copy — select the address above" y el email queda visible como texto seleccionable
4. **LinkedIn:**
   - **Given** el visitante pulsa "LinkedIn"
   - **When** se ejecuta la acción
   - **Then** se abre `https://www.linkedin.com/in/juan-gabriel-palermo` en una pestaña nueva con `rel="noopener noreferrer"`
5. **Impresión:**
   - **Given** el visitante imprime la página (`Ctrl+P`)
   - **When** se genera la vista previa
   - **Then** se oculta el AskPanel, el ViewToggle, el TimezoneWidget y los CTAs; se imprime la vista `deep` completa en tinta sobre blanco; y las URLs de contacto se muestran como texto

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Pública. El teléfono no existe en la fuente (US-01). El email se publica según la decisión A-03.
2. **Validación y Límites:** El email y la URL de LinkedIn salen de `CvContent` (validados como `email` y `url` en Zod).
3. **Estados de UI:** Vacío: N/A | Cargando: N/A | Error: escenario 3 | Éxito: escenarios 1, 2, 4 y 5.
4. **Concurrencia e Idempotencia:** Varios clics en "Copy email" reinician el temporizador de 2 s sin apilar mensajes.
5. **Datos y Borrado:** N/A.
6. **Telemetría PostHog:** `contact_clicked { channel: "email" | "linkedin" }`. "Copy email" cuenta como `channel: "email"`.

---

## US-06: Páginas 404 y de error en el estilo del documento
**Como** visitante que sigue un enlace roto **quiero** una página clara y coherente con el sitio **para** volver al CV sin fricción.

### Criterios de Aceptación (Given-When-Then)
1. **Happy Path (404):**
   - **Given** un visitante abre `/no-existe`
   - **When** el servidor responde
   - **Then** devuelve HTTP `404` con "§404 — This section doesn't exist." y el enlace "→ Back to the document" (`/`)
2. **Error inesperado:**
   - **Given** un error de render en cliente
   - **When** se activa el *error boundary*
   - **Then** se muestra "Something broke on this page." con los botones [Reload] y "Email" / "LinkedIn", sin stack trace visible
3. **Sin fuga de información:**
   - **Given** cualquier error
   - **When** se renderiza la página de error
   - **Then** no aparecen rutas internas, mensajes de excepción ni variables de entorno

### Checklist Obligatorio de 6 Bordes
1. **Autorización y Propiedad:** Pública.
2. **Validación y Límites:** N/A (sin entrada).
3. **Estados de UI:** Vacío: N/A | Cargando: N/A | Error: escenarios 1–3 | Éxito: N/A.
4. **Concurrencia e Idempotencia:** [Reload] es idempotente.
5. **Datos y Borrado:** N/A.
6. **Telemetría PostHog:** `$pageview` en la 404 (permite detectar enlaces rotos en `/prod-triage`). Sin evento nuevo.

---

## Decisiones confirmadas por el owner (2026-12-19)
| ID | Pregunta | Decisión (propuesta aceptada) |
| :--- | :--- | :--- |
| **A-01** | ¿Qué 3 logros van como highlights en la vista de 30 segundos? | (1) Lidera a 3 ingenieros modernizando un monolito WordPress de alto tráfico en UBIX → `exp-ubix`; (2) Primeras APIs públicas de Santander Argentina para partners externos → `exp-santander`; (3) Pagos QR para billeteras digitales en Santander → `exp-santander` |
| **A-02** | La cifra "48h" de ImpactStats debe ser **verdadera**. ¿Cómo la obtenemos? | Calcularla en build a partir de git: horas entre el primer commit del proyecto y el commit del lanzamiento, redondeadas ("Built in {N}h, AI-first"). El extremo final es el tag git `launch` (mientras no exista, HEAD); medir hasta HEAD haría crecer la cifra con cada commit posterior. Si pasa de 72 h se muestran días reales ("5d", "Built in 5 days, AI-first"), hasta 999 días (límite de 4 caracteres de la cifra); por encima, la cifra se omite. Se descartó "Built over one weekend" porque sería falso con más de 72 h. Nunca un número escrito a mano. **Reemplazada el 2026-12-21 por E02 D-02:** horas de trabajo reales por día con commits, hasta el tag `v1` ("Built in {N}h over {D} working days, AI-first"), con enlace a `/how-this-was-built` |
| **A-03** | ¿El email se publica en texto plano? (riesgo de spam por *scraping*) | Publicarlo, pero ensamblado en el cliente (no aparece literal en el HTML) más el botón "Copy email"; sin JS se lee "koldundev [at] gmail [dot] com" |
| **A-04** | Títulos de los puestos: el LinkedIn dice "Lead Software Engineer" (UBIX), el `Resume 2026` "Software Engineer / Tech Lead"; Codem Ipsum figura como "Full Stack Developer" | UBIX: **"Lead Software Engineer"**; Codem Ipsum: **"Co-founder & Full-Stack Engineer"**, con nota `[n]` "Freelance studio run with two partners alongside full-time roles"; UBIX con nota "Started as a freelance contract in 2024, then joined full-time" |
