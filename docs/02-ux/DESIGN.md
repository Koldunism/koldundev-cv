# DESIGN.md — Contrato Visual de koldundev-cv

- **Fuente Penpot:** Design-First en Penpot desde la épica E03 (regla `.claude/rules/22-design-first-penpot.md`); E01 y E05 se hicieron Design-Spec First. Exploración aprobada: `docs/02-ux/explorations/visual-directions.html`.
- **Dirección elegida (2026-12-19):** **A "The Spec"**, documento técnico editorial (RFC o paper), **más el bloque de cifras de impacto de C** en la portada, reinterpretado en el lenguaje de A: numerales serif grandes, leyendas en mono y líneas finas, sin fondo oscuro ni acento neón.
- **Estándar de accesibilidad:** WCAG 2.2 AA obligatorio.
- **Modo de color v1:** solo **light**, por la metáfora de "papel". *Dark mode* pasa a Post-MVP, y por eso la columna Dark de la plantilla no aplica.

## 0. Principios de identidad
1. **"Verify, don't trust":** toda afirmación importante puede llevar una referencia (`[1]`, `→ §2.1`) a su evidencia. Las citas de "Ask my CV" y "Job Fit" usan exactamente el mismo componente que las notas del documento.
2. **Tinta sobre papel:** casi todo es tinta (`text-*`) sobre papel (`bg-*`). El acento óxido se reserva para **referencias, numeración de secciones, estado y foco**. Nunca para decorar.
3. **Precisión antes que efectos:** líneas finas, cuadrícula estricta, sin sombras difusas, gradientes ni *glassmorphism*. El impacto viene de la escala tipográfica y de las cifras.
4. **Contenido real siempre:** prohibido el *Lorem Ipsum*. Todo texto de ejemplo sale de la fuente de datos del CV.

## 1. Tokens Semánticos de Color (Verificados WCAG 2.2 AA)
Ratios calculados con la fórmula de luminancia relativa de WCAG (script de verificación del 2026-12-19) contra `bg-canvas` / `bg-surface` / `bg-subtle`.

| Token CSS / Tailwind | Light (Hex) | Uso | Contraste verificado (canvas / surface / subtle) |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#FAFAF7` | Fondo principal ("papel") | Base |
| `--bg-surface` | `#FFFFFF` | Panel del chat, inputs, tabla de Job Fit | Base |
| `--bg-subtle` | `#F1F1EC` | Bloques destacados, filas alternas, skeleton | Base |
| `--text-primary` | `#17171B` | Texto principal, títulos, botón primario (fondo) | 17.09 / 17.88 / 15.78 ✅ |
| `--text-secondary` | `#3A3A42` | Texto de apoyo, notas al margen | 10.77 / 11.27 / 9.94 ✅ |
| `--text-muted` | `#5C5C66` | Metadatos en mono, fechas, leyendas de cifras | 6.32 / 6.61 / 5.83 ✅ |
| `--accent-primary` | `#B4370C` | Referencias `[n]`, `§`, enlaces, estado "available", anillo de foco | 5.75 / 6.01 / 5.31 ✅ |
| `--accent-hover` | `#8F2B09` | Hover y activo de enlaces y referencias | 7.98 / 8.34 / 7.36 ✅ |
| `--on-accent` | `#FFFFFF` | Texto sobre fondo `accent-primary` / `accent-hover` | 6.01 / 8.34 ✅ |
| `--on-ink` | `#FAFAF7` | Texto sobre fondo `text-primary` (botón primario) | 17.09 ✅ |
| `--status-success` | `#0B6B3A` | Job Fit "Match", CI en verde | 6.32 / 6.61 / 5.83 ✅ |
| `--status-warning` | `#8A5A00` | Job Fit "Partial", métricas desactualizadas | 5.67 / 5.93 / 5.23 ✅ |
| `--status-danger` | `#B42318` | Errores, Job Fit "Gap" | 6.29 / 6.57 / 5.80 ✅ |
| `--border-strong` | `#8A8A93` | Bordes de inputs, textarea y controles (≥ 3:1 no textual) | 3.27 / 3.42 / 3.02 ✅ |
| `--border-default` | `#D9D9D2` | **Solo líneas decorativas** entre filas o secciones; nunca como único indicador de un control o estado | 1.36 (decorativo, exento) |

**Reglas:**
- El estado nunca se comunica solo con color. Job Fit usa icono más texto: `✓ Match` / `◐ Partial` / `✕ Gap`.
- Los enlaces dentro de un párrafo llevan subrayado además del color.

## 2. Tipografía y Escala
- **Fuente principal (display + lectura):** **Newsreader** (serif con eje óptico, Google Fonts, OFL), pesos 400, 600 y 400 italic.
- **Fuente Mono (metadatos, cifras de leyenda, citas, código):** **IBM Plex Mono** (OFL), pesos 400 y 500.
- Máximo 2 familias (cumplido). Carga con `font-display: swap`, subset latino y tamaños de fallback ajustados para que **CLS < 0.05**.
- **Numerales:** `font-variant-numeric: lining-nums tabular-nums` en cifras, fechas y tablas.

| Token | Familia | Desktop (≥1280) | Mobile (375) | Peso | Line-height | Uso |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `display-name` (`h1`) | Newsreader | 64px | 40px | 600 | 1.02, tracking −0.02em | Nombre (1 único `h1` por vista) |
| `display-stat` | Newsreader | 72px | 48px | 600 | 1.0 | Cifras de impacto (bloque inspirado en C) |
| `role` | Newsreader italic | 26px | 20px | 400 | 1.3 | Titular "Software & Product Engineer, AI-first." |
| `h2` | Newsreader | 32px | 26px | 600 | 1.2 | Título de sección (precedido por `§n` en mono) |
| `h3` | Newsreader | 22px | 20px | 600 | 1.3 | Puesto o empresa, título de caso |
| `lead` | Newsreader | 21px | 18px | 400 | 1.55 | Resumen (máx. 62ch) |
| `body` | Newsreader | 18px | 17px | 400 | 1.6 | Texto corrido (máx. 68ch) |
| `meta` | IBM Plex Mono | 13px | 12px | 400 | 1.5, tracking +0.02em | Fechas, ubicación, numeración de sección (`§2 — EXPERIENCE`, mayúsculas) |
| `caption` | IBM Plex Mono | 13px | 13px | 400 | 1.5 | Leyendas de cifras, notas al margen, chips de cita |
| `ui` | IBM Plex Mono | 14px | 14px | 500 | 1.2 | Botones, toggle de vista, etiquetas de input |

> El tamaño mínimo de texto es 12px y solo para `meta` en móvil; todo texto de lectura es ≥ 17px.

## 3. Espaciado, Radios y Breakpoints
- **Unidad base:** 4px. Escala única: `4, 8, 12, 16, 24, 32, 48, 64` (más `96` y `128` solo para el ritmo vertical entre secciones en desktop).
- **Radios:** `none: 0` por defecto (estética de documento). `sm: 2px` en inputs, botones y chips; `md: 4px` en el panel del chat y la tabla de Job Fit. Sin radios grandes ni pastillas.
- **Sombras:** ninguna. La separación se logra con líneas (`border-default`) y cambio de fondo (`bg-surface` / `bg-subtle`).
- **Breakpoints:** Mobile `375px` | Tablet `768px` | Desktop `1280px`.
- **Cuadrícula del documento:**
  - **Desktop (≥1280):** contenedor máx. `1120px`, columna principal `minmax(0, 68ch)` más **columna de notas al margen `240px`**, gap `48px`, padding lateral `64px`.
  - **Tablet (768–1279):** una columna; las notas al margen se convierten en **notas al pie** bajo cada bloque; padding `32px`.
  - **Mobile (<768):** una columna, padding `20px`. Las referencias `[n]` abren un popover accesible (`<details>` o *disclosure*) en lugar de notas al margen.

## 4. Inventario de Componentes
| Componente | Variantes | Estados obligatorios | Notas |
| :--- | :--- | :--- | :--- |
| **DocMeta** (barra superior) | — | — | Mono `meta`: `DOC JGP-CV · rev YYYY.MM` (rev = fecha del último deploy), ubicación y zona horaria, `AvailabilityPill`. Línea inferior `border-default`. |
| **AvailabilityPill** | `available` | — | `● Open to remote / hybrid BCN` en `accent-primary`. El punto es decorativo; el texto lleva el significado. |
| **ImpactStats** (C adaptado a A) | 4 celdas | — | Cuadrícula de 4 columnas (2×2 en móvil) separada por líneas verticales finas. Cifra en `display-stat` y leyenda en `caption` mono, con referencia `[n]` a su evidencia. Cifras v1: `7+` years · `3` engineers led · `1st` public APIs at Santander AR · horas de construcción de este sitio: cifra `{N}h` con la leyenda "Built in {N}h over {D} working days, AI-first →" como enlace `accent-primary` subrayado a `/how-this-was-built` (E02 D-02; Penpot "E02 · How this was built", tableros 03 summary stat, aprobado el 2026-12-21). Sin animación de conteo. |
| **SectionHeading** | — | — | `§n — TITLE` en `meta` con `accent-primary`, más `h2`. Los `§` son anclas enlazables (`#s2`). |
| **ExperienceRow** | `summary` / `deep` | — | Cuadrícula `120px` (fechas en mono) + contenido. En `deep` se despliegan los bullets y la línea de tecnologías. |
| **Sidenote / Footnote** | margen (desktop) / pie (tablet) / popover (móvil) | default, hover (se resalta la referencia vinculada), focus-visible | La referencia `[n]` es un enlace bidireccional. |
| **CitationChip** | `→ §2.1` | default, hover, focus-visible | El mismo componente para notas y citas de IA. Lleva al ancla (abre la vista que la muestra si hace falta: la detallada para las secciones §n, la de 30 segundos para `#key-figures`; header y DocMeta están en ambas, #98) y la resalta 2 s con `bg-subtle` y un contorno de 2px `accent-primary` (Penpot E03 · citation, aprobado 2026-12-20; sin animación si `prefers-reduced-motion`). El fondo se extiende 8px alrededor del bloque con una sombra y el contorno va en ese borde (`outline-offset` 8px), así el texto no toca el borde y nada se mueve (CLS 0). La etiqueta sale del contenido del CV: el nombre corto de la empresa si lo tiene (`shortName`, ej. `§1.1 UBIX`), si no el nombre completo. |
| **ViewToggle** | `30-second view` / `Deep dive` | default, hover, focus-visible, selected (`aria-pressed`) | Control segmentado en mono `ui`, borde `border-strong`; la opción seleccionada lleva fondo `text-primary` y texto `on-ink`. Estado reflejado en la URL (`?view=deep`). |
| **Button** | `primary` (fondo ink) · `secondary` (borde `border-strong`) · `link` (subrayado, accent) | default, hover, focus-visible, disabled, loading | `ui` mono. Alto mínimo 44px en móvil y 40px en desktop. `loading` mantiene el ancho y anuncia "Working…" vía `aria-live`. |
| **AskPanel** ("Ask this document") | aside fijo (desktop) / *bottom sheet* (móvil) | ver `user-flows.md` §F2 | Borde `1px text-primary`, fondo `bg-surface`. Las preguntas se muestran en mono con `>`; las respuestas en `body` con `CitationChip`. Aviso de privacidad visible debajo del input. Desde 1280px: aside fijo de 400px (`radius md`, 24px del borde) y el documento reserva su espacio; por debajo, barra inferior de 72px → *bottom sheet* modal (`<dialog>`, scrim `text-primary` al 40%) → barra minimizada con la última pregunta y "Expand". Avisos de error / límite / presupuesto: borde izquierdo de 2px en `status-danger` / `status-warning` / `text-primary`. Implementado en `src/app/(cv)/_components/ask/`. |
| **TextField / TextArea** | pregunta (1 línea, máx. 500) · descripción de puesto (multilínea, máx. 6 000) | default, hover, focus-visible, invalid, disabled | Borde `border-strong`; foco 2px `accent-primary`; contador de caracteres en `caption`; error inline en `status-danger` con icono y texto. |
| **JobFitDrawer** ("Check fit with your role") | drawer (≥ 1280px) / hoja a pantalla completa | ver `user-flows.md` §F3 | `<dialog>` modal: 720px a la derecha con borde izquierdo `1px text-primary` y scrim `text-primary` al 40%; por debajo de 1280px ocupa toda la pantalla. Cabecera como AskPanel (`§ Job Fit` en `caption` accent, `h3` serif, explicación en `caption` mono) con [Close ✕]. Avisos con el mismo `Notice` de Ask. Al seguir una cita deja el botón fijo `↩ Back to Job Fit results` (fondo `text-primary`, texto `on-ink`, 44px de alto). Penpot "E04 · Job Fit". Implementado en `src/app/(cv)/_components/job-fit/`. |
| **JobFitTable** | tabla (≥ 768px) / tarjetas (móvil) | ver `user-flows.md` §F3 | Columnas: Requirement (31%) · Evidence (cita literal en serif itálica entre comillas + `CitationChip`; en gap "No evidence in my CV" en `text-muted`; en partial "Note: …" en `caption`) · Status (`✓ Match` / `◐ Partial` / `✕ Gap` en mono con su color de estado). Primero el resumen ("9 of 12 requirements with evidence · 3 honest gaps", cifras en semibold). En móvil, cada fila pasa a tarjeta apilada (estado, requisito en semibold, evidencia). |
| **BuildTimeline** ("How this was built", página `/how-this-was-built`) | éxito · vacío ("Not run yet", "Metrics appear after the first CI run.") · métricas desactualizadas ("⚠ Last updated", `status-warning`) | ver `user-flows.md` §F4 | Página "Appendix A" del mismo estilo de documento, sin panel Ask. Días de trabajo en 3 columnas mono (Day 1 · Day 2 · Total). Lista numerada de fases (01 Discovery … 07 Ops): número `h3` en `accent-primary`, nombre `h3` serif, skills en `caption` mono una por línea, documentos como enlaces mono `accent-primary` subrayados con "↗" y "(opens in a new tab)" para lectores de pantalla, meta "Day N · fecha · sha7" en `meta` mono. Métricas de CI en una tabla `dl` mono (escaneo `✓ pass` en `status-success`, `✕ n findings` en `status-danger`) con "Generated … UTC from commit sha7" y "View CI run ↗". Penpot "E02 · How this was built", aprobado el 2026-12-21. |
| **TimezoneWidget** | — | sin JS o en build: solo "Barcelona (UTC+1)" (sin hora, porque quedaría congelada) · con JS: la hora actual más el solape | "Barcelona 14:32 (UTC+1) · Your time 08:32 · ~5h of overlapping work hours". Si no se puede detectar la zona horaria del visitante, solo se muestra Barcelona. |
| **Alert / InlineStatus** | info · warning · danger | — | Línea izquierda de 2px del color de estado, icono más texto, `role="status"` (info) o `role="alert"` (danger). Sin toasts flotantes. |
| **Skeleton** | línea de texto, fila de tabla | — | Bloques `bg-subtle` con las dimensiones finales (layout estable, CLS 0). Pulso de opacidad desactivado con `prefers-reduced-motion`. |

## 5. Reglas de Interacción y Accesibilidad
- **Foco teclado:** `outline: 2px solid var(--accent-primary)` con `outline-offset: 2px` (`:focus-visible`); contraste del anillo ≥ 5.31:1 sobre todos los fondos.
- **Área táctil:** mínimo `44×44px` en acciones primarias en móvil (enviar pregunta, analizar puesto, cambiar de vista) y `≥ 24×24px` en cualquier control (`CitationChip` incluido, con padding).
- **Jerarquía:** un solo `<h1>` (nombre), `h2` por sección y `h3` por ítem, sin saltos. Primer enlace "Skip to content".
- **Contenido dinámico:** las respuestas del chat se anuncian con `aria-live="polite"` cuando terminan, no token a token. Job Fit anuncia el resumen.
- **Iconos UI:** `lucide-react` con `strokeWidth={1.75}`, siempre con texto o `aria-label`. Los indicadores de estado usan glifos tipográficos (`✓ ◐ ✕ ●`).
- **Motion:** solo transiciones ≤ 150ms de color, fondo o opacidad. Nada de parallax, contadores animados ni scroll-jacking. `prefers-reduced-motion: reduce` desactiva todas las transiciones y el resaltado animado.
- **Impresión:** `@media print` limpia el panel del chat, el toggle y el widget, de modo que el documento imprime como un CV editorial (coherente con la metáfora; no es el no-go "generar PDF").

## 6. Rúbrica Visual de 7 Ejes (autoevaluación sobre la exploración A + C)
| Eje | Puntuación | Justificación / corrección aplicada |
| :--- | :--- | :--- |
| 1. Jerarquía visual | 4/5 | Nombre → rol → cifras → CTA "Ask this document" se leen en menos de 2 s. Corrección: el CTA de "Ask my CV" debe estar visible sin scroll también en móvil (botón fijo que abre un *bottom sheet*). |
| 2. Composición y alineación | 5/5 | Columna principal más margen de notas, cuadrícula de 4 px, sin elementos huérfanos. |
| 3. Tipografía | 4/5 | Contraste serif/mono claro. Corrección: el `body` en móvil sube a 17px y el `meta` no baja de 12px. |
| 4. Color | 5/5 | Tinta más un único acento semántico; ningún estado depende solo del color. |
| 5. Espaciado | 4/5 | Escala de 4 px estricta. Corrección: ritmo vertical entre secciones fijado en `96px` en desktop y `48px` en móvil para que el documento "respire" sin perder densidad. |
| 6. Contenido realista | 5/5 | La exploración usa los datos reales del CV; la v1 lee de la fuente de datos única. |
| 7. Identidad coherente con el ICP | 5/5 | Para un *hiring manager* técnico: transmite rigor, verificabilidad y criterio de producto, y se aleja del cliché de portfolio dev. |
