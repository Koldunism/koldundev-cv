# User Flows — koldundev-cv (v1)

- **Fecha:** 2026-12-19
- **Fuente:** `docs/01-discovery/PRD.md` (E-01 … E-05) + `docs/02-ux/DESIGN.md`
- **Usuario principal:** entrevistador o *hiring manager* de un proceso activo que llega por un enlace compartido por Juan Gabriel (desde email, LinkedIn o el chat de la entrevista). Suele tener **poco tiempo** y a menudo abre la web en el móvil la primera vez.
- **Idioma de la UI:** inglés. El micro-copy de este documento es el texto final.

## Mapa general

```mermaid
flowchart TD
    L[Shared link<br/>/ or /?view=deep] --> S["30-second view<br/>(default)"]
    S -->|ViewToggle| D[Deep dive]
    D -->|ViewToggle| S
    S --> A[Ask this document<br/>F2]
    D --> A
    S --> J[Job Fit<br/>F3]
    D --> J
    S --> B[How this was built<br/>F4]
    D --> B
    A -->|CitationChip| D
    J -->|CitationChip| D
    S --> C[Contact<br/>F5]
    D --> C
```

---

## F1 — Primera visita: escanear en 30 segundos → profundizar (E-01)
- **Punto de entrada:** enlace compartido (`/`). Con `?view=deep` abre directamente "Deep dive".
- **Objetivo del usuario:** decidir en menos de 30 s si el perfil encaja y qué le preguntará a Juan Gabriel.

```mermaid
flowchart LR
    A[Open link] --> B[DocMeta: location,<br/>timezone, availability]
    B --> C[h1 name + role]
    C --> D[ImpactStats: 7+ · 3 · 1st · 48h]
    D --> E{Enough?}
    E -->|Yes| F[Contact: email or LinkedIn]
    E -->|Wants detail| G[Toggle → Deep dive<br/>URL ?view=deep]
    E -->|Has a question| H[F2 Ask]
    E -->|Has a job description| I[F3 Job Fit]
```

**Camino feliz (30-second view):** DocMeta → nombre y rol → resumen (`lead`, ≤ 3 líneas) → ImpactStats → 3 logros clave con referencias → stack principal → TimezoneWidget → CTAs ("Ask this document", "Check fit with your role", "Email", "LinkedIn").

**Estados de la vista:**
| Estado | Comportamiento |
| :--- | :--- |
| **Vacío** | No aplica a los visitantes: el contenido se genera en build desde la fuente de datos única. **Regla de build:** si una sección opcional no tiene datos (ej. sin certificaciones), la sección no se renderiza y no queda ningún encabezado huérfano. El schema Zod de la fuente de datos falla el build si faltan campos obligatorios (nombre, rol, experiencia). |
| **Cargando** | No hay loading de contenido: HTML estático o pre-renderizado. Las fuentes se cargan con fallback ajustado para que **CLS < 0.05**. La página es estática (ADR-001): en build el TimezoneWidget renderiza solo "Barcelona (UTC+1)" con el espacio reservado; la hora actual y el solape con la zona horaria del visitante se calculan en el cliente tras hidratar (sin cambio de layout). Corregido tras la auditoría cruzada de `/arch-blueprint`. |
| **Error recuperable** | Página 404 propia en el mismo estilo: "§404 — This section doesn't exist. → Back to the document". Página de error genérica con "Reload" y los enlaces de contacto como alternativa. Si falla JS, todo el CV sigue legible; solo se ocultan Ask y Job Fit, con el mensaje "Interactive features need JavaScript. The full CV is below." |
| **Datos reales** | Textos largos probados con contenido real: el bullet más largo de UBIX (≈ 190 caracteres) sin truncar; los nombres largos ("Santander Tecnología Argentina") pasan a varias líneas sin romper la cuadrícula; las cifras de ImpactStats no se reducen por debajo de 48px en móvil (2×2). |

**Micro-copy crítico:**
- Toggle: `30-second view` / `Deep dive`
- Disponibilidad: `● Open to remote (worldwide) or hybrid in Barcelona`
- Leyenda de 48h: `to build this site, AI-first → see how` (enlaza a F4)

---

## F2 — Ask this document (E-03)
- **Punto de entrada:** botón "Ask this document" del documento, el aside fijo (desde 1280px) o la barra inferior fija que abre un *bottom sheet* (por debajo de 1280px, tablet incluida), o una pregunta sugerida. Diseño aprobado en Penpot (páginas E03 Desktop / Tablet / Mobile, 2026-12-20); implementado en `src/app/(cv)/_components/ask/`.
- **Objetivo del usuario:** resolver una duda concreta sin leer todo el CV y comprobar la respuesta en la fuente.

```mermaid
flowchart TD
    A[Open AskPanel] --> B[Suggested questions<br/>+ privacy note]
    B --> C[Type or pick question]
    C --> D{Valid?<br/>1–500 chars}
    D -->|No| E[Inline error<br/>keep text]
    E --> C
    D -->|Yes| F[Streaming answer]
    F --> G{Server result}
    G -->|Answer with citations| H[Answer + CitationChips]
    G -->|Out of scope| I[Polite refusal<br/>+ suggestions]
    G -->|429 rate limit| J[Rate-limit notice<br/>countdown, input paused]
    J -->|Countdown ends| C
    G -->|503 daily budget| M[Resting for today<br/>input closed]
    G -->|5xx / timeout| K[Error + Retry<br/>keeps question]
    F -->|Stop| C
    H -->|Click chip| L[Deep view + scroll<br/>+ highlight §]
    L -->|Below 1280px| N[Sheet minimized<br/>bar: last question + Expand]
    N -->|Expand| H
    K -->|Retry| F
```

**Estados:**
| Estado | Comportamiento y copy |
| :--- | :--- |
| **Vacío** (primera vez) | Título "Ask this document". Subtítulo: "Answers come only from my verified CV data, and each one cites its source." 3 preguntas sugeridas (chips): "Has he led engineering teams?", "What did he build at Santander?", "Is he open to remote or hybrid roles?". Aviso debajo del input: "Please don't include personal data. Questions are stored for up to 90 days to improve answers. → Privacy". |
| **Cargando** | La pregunta aparece al instante en el hilo (`> question`, mono). Debajo, un skeleton de 2 líneas hasta el primer token; después, el texto entra por streaming. "Send" se reemplaza por "Stop" en el mismo lugar; Stop cancela la petición y devuelve la pregunta al input (un doble clic en Send no la cancela). Si no llega el primer token en 8 s: "Still thinking…". |
| **Error recuperable** | **Validación:** "Type a question (max 500 characters)." con el contador en rojo y el texto conservado. **Límite de peticiones (429):** "You've reached the question limit for now. Try again in {mm:ss}, or read the full CV below." El input queda deshabilitado con cuenta atrás (placeholder "Questions paused — mm:ss") y al terminar recupera la pregunta. **Fallo del servidor o timeout:** "Something went wrong on my side. Your question is still here." con [Retry]. **Tope global diario alcanzado:** "Ask is resting for today (daily budget reached). The full CV and Job Fit's evidence are below." Input cerrado con el placeholder "Back tomorrow (00:00 UTC)". Un error a mitad de respuesta descarta el texto parcial. |
| **Datos reales** | Respuesta en `body` con 1–3 `CitationChip` (`→ §1.1 UBIX`: nombre corto de la empresa si el CV lo define, si no el nombre completo, ej. `§1.2 Santander Tecnología Argentina`) y la línea "X.X s · N source(s)". La respuesta completa se anuncia una vez por `aria-live`. Las respuestas largas (≈ 150 palabras, el máximo permitido por `max_tokens`) hacen scroll dentro del panel, no de la página. **Negativa (fuera de alcance o *injection*):** "That isn't in Juan's verified CV data, so I won't guess. You could ask about his experience, stack, availability or education." (Voice: the UI copy is first person from Juan; the assistant always talks about Juan in third person and never pretends to be him.) Sin cita, y el evento registra `refused: true`. El hilo visible no tiene tope; al modelo se envían como contexto solo los últimos 10 turnos (5 preguntas y respuestas). Sin memoria entre sesiones: recargar la página empieza de cero. |

**Puntos de abandono:** sin respuesta visible en 3 s (se mitiga con el streaming y el skeleton); pensar que la IA inventa (se mitiga con las citas y el subtítulo); el *bottom sheet* tapando el contenido citado (al pulsar una cita, el sheet se minimiza y hace scroll a la sección).

---

## F3 — Job Fit (E-04, P1)
- **Punto de entrada:** CTA "Check fit with your role" (en 30-second view y en Deep dive) → *drawer* modal de Job Fit (owner, 2026-12-22): 720px a la derecha desde 1280px y hoja a pantalla completa por debajo. Penpot "E04 · Job Fit"; aprobación delegada por el owner el 2026-12-22.
- **Objetivo del usuario:** ver con evidencia qué requisitos de **su** puesto cubre Juan Gabriel y cuáles no.

```mermaid
flowchart TD
    A[Open Job Fit] --> B[Paste job description]
    B --> C{Valid?<br/>200–6000 chars}
    C -->|No| D[Inline error]
    D --> B
    C -->|Yes| E[Analyze]
    E --> F{Result}
    F -->|OK| G[Summary + JobFitTable]
    F -->|Not a job description| H[Ask to paste a real one]
    F -->|429| I[Rate-limit notice]
    F -->|503| M[Budget notice]
    F -->|5xx| J[Error + Retry<br/>keeps text]
    G --> K[CitationChip → §<br/>drawer closes]
    K --> N[↩ Back to Job Fit results]
    N --> G
    G --> L[Ask a follow-up → F2]
```

**Estados:**
| Estado | Comportamiento y copy |
| :--- | :--- |
| **Vacío** | Título "Check fit with your role". Texto: "Paste the job description. You'll get each requirement mapped to evidence from my CV, including honest gaps. The text is analyzed once and **not stored**." Textarea vacío con el placeholder "Paste the full job description (responsibilities + requirements)…" y el contador `0 / 6,000` (cuenta lo mismo que el servidor: sin espacios al principio ni al final). |
| **Cargando** | El botón "Analyze" pasa a `loading`. Skeleton de la tabla con 6 filas de alto fijo y el mensaje `aria-live`: "Reading the requirements… mapping evidence…". Tiempo esperado en p95: < 15 s. Si pasa de 20 s: "Taking longer than usual…" con opción [Cancel]. |
| **Error recuperable** | **Muy corto:** "That looks too short to be a job description (min 200 characters)." **Muy largo:** "Please trim it to 6,000 characters (requirements section is enough)." **No es una oferta de empleo:** "I couldn't find job requirements in that text. Paste a job description to compare." **Texto con caracteres invisibles (400):** "Please paste plain text: hidden formatting characters are not allowed." **Límite (429):** "Job Fit is limited to 3 analyses per hour. Try again in {mm:ss}." con "Analyze" deshabilitado hasta el fin de la cuenta. **Presupuesto diario (503):** "Job Fit is resting for today (daily budget reached)." **5xx:** "The analysis failed on my side. Your text is still here." con [Retry]. El texto pegado se conserva en todos los casos. |
| **Datos reales** | Resumen: "**9 of 12** requirements with evidence · **3 honest gaps**". Tabla Requirement · Evidence · Status: (`✓ Match` con cita, `◐ Partial` con cita y nota de la diferencia, `✕ Gap` con la frase literal "No evidence in my CV", sin justificaciones inventadas). Hasta 20 requisitos; si la oferta tiene más: "Showing the 20 most specific requirements." Los requisitos largos se ajustan en varias líneas; en móvil cada fila es una tarjeta. Encima del resumen, la barra "Your job description · N characters" con [Edit text], que vuelve al formulario con el texto. El resumen recibe el foco al llegar. CTA final: "Ask a follow-up" (cierra el drawer y abre F2) y "Email me about this role" (abre `mailto:` con el asunto "About your fit for a role", sin incluir el texto de la oferta). Al seguir una cita, el drawer se cierra, la página va a la sección y aparece "↩ Back to Job Fit results", que reabre el mismo resultado; cerrar con [Close ✕] o `Escape` también lo conserva en memoria hasta recargar. |

---

## F4 — How this was built (E-02)
- **Punto de entrada:** la cifra "Built in {N}h over {D} working days, AI-first →" de ImpactStats y el enlace "How this was built" del pie del documento. Página propia `/how-this-was-built` ("Appendix A"), **sin el panel Ask**: Ask solo responde sobre el CV (owner, 2026-12-21; diseño en Penpot "E02 · How this was built", aprobado el 2026-12-21).
- **Objetivo del usuario:** verificar que "AI-first" es un proceso real y auditable, no un eslogan.

```mermaid
flowchart LR
    S[ImpactStats / footer link] --> A[/how-this-was-built/]
    A --> W[Working days<br/>Day N · hours · commits]
    A --> B[Timeline 01→07<br/>phase · skills · documents]
    B --> C[Open artifact on GitHub<br/>new tab]
    A --> D[CI metrics table<br/>generated at build]
    D --> E[Open CI run / repo]
```

**Estados:**
| Estado | Comportamiento y copy |
| :--- | :--- |
| **Vacío** | Fases todavía no ejecutadas: la fila aparece en `text-muted` con "Not run yet" y sin enlace (nunca un enlace roto). Métricas antes del primer CI: "Metrics appear after the first CI run." Nunca se muestran cifras inventadas ni marcadores de posición. |
| **Cargando** | No aplica: datos generados en build (estáticos). |
| **Error recuperable** | `build-metrics.json` inválido: el build **no falla**, la sección muestra el estado vacío y el log de build dice `build-metrics.json invalid: <campo>`. Métricas con más de 30 días en el momento de la visita (lo calcula el navegador: la página es estática): la tabla se muestra con "⚠ Last updated {date}" (`status-warning`). Sin historial de git (clon superficial fuera del deploy): no hay días de trabajo ni fecha/hash por fase, pero sí los enlaces; el deploy de producción exige historial completo y el tag `v1`. |
| **Datos reales** | Días de trabajo ("Day 1 · 2026-12-19 · 13h · 42 commits" … "Total · 2 working days · 19h · 51 commits"), medidos de git hasta el tag `v1`. 7 fases con sus skills, hasta 3 documentos (`idea-brief.md ↗`, carpetas con su recuento: "adrs/ · 7 ADRs") y "Day N · fecha · sha7"; la fase 06 apunta a las métricas de la página ("CI metrics of this deploy ↓"). Tabla de métricas: commits, tests (passed / total), cobertura %, Lighthouse (4 categorías), `sec-shield` (✓ / hallazgos) y "Generated {ISO date} from commit {sha}". Las rutas largas de los documentos se ajustan en varias líneas sin desbordar en móvil. |

---

## F5 — Contacto y descarga (E-01 / E-05)
| Estado | Comportamiento y copy |
| :--- | :--- |
| **Vacío** | No aplica (enlaces estáticos). |
| **Cargando** | No aplica. |
| **Error recuperable** | Si el visitante no tiene cliente de correo, el email también se muestra como texto seleccionable más un botón "Copy email" → "Copied ✓" (`role="status"`). |
| **Datos reales** | "Email" y "LinkedIn" (nueva pestaña). **Sin descarga de PDF: la web es el CV** (decisión del owner del 2026-12-19). **El teléfono nunca se muestra.** |

---

## Privacidad (transversal, E-05)
- **Pie de página:** "Privacy: no cookies. Anonymous usage analytics. Questions asked to 'Ask this document' are kept up to 90 days; job descriptions are never stored. → Privacy notice".
- Página `/privacy` con el mismo estilo de documento, con secciones `§1 What is collected`, `§2 Why`, `§3 Retention`, `§4 Contact to delete`.
