# Idea Brief — koldundev-cv

- **Fecha:** 2026-12-19
- **Estado:** Validado
- **Apetito de tiempo (Shape Up):** 1 fin de semana (sábado 19 y domingo 20 de diciembre de 2026) para la primera versión pública. Tiempo fijo, alcance variable; después se itera.

## 1. Problema Verificable (Evidencia actual)
- **Evento disparador:** Juan Gabriel tiene procesos de selección activos (búsqueda iniciada a mediados de diciembre de 2026; consigue entrevistas sin problema). En las entrevistas le preguntan "¿qué construiste últimamente?" y no tiene nada público que enseñar.
- **Solución actual (*Status Quo*):** CV en PDF (`Resume 2026`) y perfil de LinkedIn, más una explicación oral de proyectos. Su trabajo de UBIX y de Santander es privado o confidencial, así que no lo puede mostrar.
- **Costo del dolor:** Su perfil "AI-first / Product Engineer" se queda en algo que afirma pero no puede demostrar, justo en las fases que deciden la oferta (entrevista técnica y *hiring manager*). No es un problema de conseguir entrevistas sino de diferenciarse dentro de ellas.

## 2. ICP (Perfil de Cliente Ideal)
- **Quién usa el producto:** *Hiring managers*, *tech leads*, CTOs y paneles técnicos de procesos **en curso** para puestos de Software / Product Engineer remotos (en cualquier país) o remotos/híbridos en Barcelona. Llegan por un enlace que Juan Gabriel comparte durante o después de la entrevista.
- **Quién paga (si es distinto):** Nadie: es un activo personal. El coste lo asume Juan Gabriel (hosting en plan gratuito y API de Claude con tope).
- **Dónde encontrar a los primeros 10 usuarios:** Los entrevistadores de sus procesos activos actuales, en el CV en PDF y en el perfil de LinkedIn.

## 3. Propuesta de Valor y Monetización
- **Núcleo único del MVP:** Una web-CV en inglés que **es en sí misma el proyecto que enseña**: presenta su trayectoria como *Software & Product Engineer, AI-first* e incluye "Ask my CV", un chat de IA que responde solo con sus datos verificados. La sección "How this was built" documenta, con enlaces al repo público, cómo se construyó en un fin de semana usando su suite de skills de Claude Code.
- **Por qué cambiarían (*Switching Cost*):** Frente al PDF o LinkedIn, el entrevistador obtiene una demo en vivo y un proceso de ingeniería verificable (PRD, ADRs, tests, auditorías, commits) en lugar de afirmaciones. Abrirla no le cuesta nada: es un enlace.
- **Modelo de ingresos y ticket hipotético:** No tiene ingresos. En su lugar:
  - **Métrica de éxito:** el enlace se comparte en al menos 3 procesos activos y se registra al menos 1 sesión de "Ask my CV" de un entrevistador (PostHog).
  - **Coste máximo:** API de Claude ≤ 10 USD/mes, con tope de gasto en la consola de Anthropic; hosting y base de datos en planes gratuitos.

## 4. Trampas de Alcance (*Rabbit Holes* y *No-gos*)
- **Rabbit Holes a evitar:**
  - Montar RAG o una base de datos vectorial: el CV cabe entero en el contexto del modelo.
  - Pulir animaciones y efectos visuales indefinidamente a costa de entregar.
  - Que el proceso de 18 skills consuma el fin de semana sin publicar nada: la web estática se publica primero.
  - Tener contenido duplicado: el CV vive en una única fuente de datos estructurada, de la que leen tanto la web como "Ask my CV".
- **No-gos explícitos de v1:**
  - [ ] Blog, CMS o panel de administración.
  - [ ] Login o cuentas para visitantes.
  - [ ] Varios idiomas: solo inglés.
  - [ ] Generar el CV en PDF desde la web.
  - [ ] Memoria del chat entre sesiones, voz o subida de archivos.
  - [ ] RAG o base de datos vectorial.
  - [ ] 3D o animaciones pesadas.
  - [ ] Publicar el número de teléfono.
  - [ ] Cualquier detalle confidencial de UBIX o Santander (código, clientes o métricas internas no aprobadas).

## 5. Supuestos Fatales (Ordenados por Riesgo)
| # | Supuesto crítico | Impacto si falla | Cómo validarlo barato |
| :--- | :--- | :--- | :--- |
| 1 | "Ask my CV" no inventa información ni se deja manipular (*prompt injection*) | Mortal (daño de reputación frente a quien lo evalúa) | Responde solo con una fuente JSON verificada y rechaza explícitamente lo que esté fuera de alcance. Antes de publicar, pasa una batería de preguntas maliciosas y fuera de tema como test automatizado. |
| 2 | El endpoint público de IA no provoca abuso ni un gasto descontrolado | Alto | Límite de peticiones por IP, `max_tokens` bajo, longitud máxima de cada pregunta y tope de gasto mensual en la consola de Anthropic. |
| 3 | Un fin de semana alcanza para recorrer la suite y entregar | Alto | Orden de entrega: sábado, web estática publicada; domingo, "Ask my CV". Si no da el tiempo, "Ask my CV" se publica después sin bloquear la web. |
| 4 | Los entrevistadores abren el enlace y usan el chat | Medio | Eventos de PostHog (visita, inicio de chat, preguntas) y compartir el enlace en 2–3 procesos actuales. |
| 5 | Hacer público el repo y el proceso no expone datos privados (de empleadores o personales) | Medio | `.gitignore` de `source/` ya activo; pasar `/sec-shield` (escaneo de secretos) y una revisión de contenido por Juan Gabriel antes de cambiar el repo a público. |
