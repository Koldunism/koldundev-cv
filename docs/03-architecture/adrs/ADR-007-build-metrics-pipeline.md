# ADR-007: Métricas de "How this was built" generadas en CI y embebidas en el build

- **Fecha:** 2026-12-19
- **Estado:** Aceptado

## 1. Contexto
E-02 exige mostrar métricas **reales** (commits, tests, cobertura, Lighthouse y `sec-shield`), nunca escritas a mano. Como el sitio es estático, las métricas tienen que existir **antes** del build que las muestra. Si el deploy lo dispara la integración Git de Vercel, ese build no tiene acceso a los resultados del CI del mismo commit.

## 2. Decisión
- **Un único pipeline en GitHub Actions es el que despliega:** `install → typecheck → lint → test (con cobertura) → build → Lighthouse sobre el build de producción local → escaneo de secretos → generar build-metrics.json → build de Vercel con ese archivo → deploy con la CLI de Vercel`.
- **`build-metrics.json`** (no versionado: artefacto del pipeline) con el schema Zod `BuildMetrics`: `generatedAt`, `commitSha`, `commitCount`, `tests {passed, total}`, `coveragePct`, `lighthouse {performance, accessibility, bestPractices, seo}` y `secretsScan {status, findings}`. La línea de tiempo de fases se genera en build a partir de los archivos de `docs/` que existen y de `git log` (fecha y hash corto del commit que creó cada documento).
- **Integración Git de Vercel con deploy automático desactivada** para producción (solo despliega el pipeline). Los previews de PR pueden mantenerse sin métricas (estado vacío de `user-flows` §F4).
- **`ciRunUrl`** (opcional, añadido el 2026-12-21): URL del run que generó el archivo, aceptada solo si es un run de este repositorio; la página enlaza "View CI run" a ella. En un fork o fuera de github.com el campo se omite y el enlace apunta a la página de Actions.
- **Historial congelado en `v1`** (2026-12-21, sustituye al tag `launch`): los días de trabajo y la fecha de cada fase se miden de git hasta el tag `v1`. El deploy exporta `REQUIRE_FREEZE_TAG=true` y el build falla si falta el tag o el clon es superficial, para no publicar una cifra que siga creciendo. Fuera del deploy, un clon superficial no muestra días ni fechas (nunca las de su único commit). Límite conocido: `main` se integra por *squash merge*, así que cada commit lleva la hora del merge y "primer a último commit" mide el trabajo integrado, a la baja.
- **Sin métricas** (pipeline parcial o fallo de lectura): el build **no falla** y la sección muestra el estado vacío o "Last updated" (`user-flows` §F4).
- **Secretos en GitHub Actions:** token de Vercel, más la clave de Anthropic solo para el job de evals manual o de la rama principal (ADR-004 §6).

## 3. Alternativas Evaluadas
| Opción | Ventajas | Desventajas / Riesgos |
| :--- | :--- | :--- |
| **CI que genera métricas y despliega (elegida)** | Métricas del mismo commit; determinista; el CI hace de compuerta real antes de publicar | Más configuración inicial del pipeline |
| Integración Git de Vercel + métricas leídas en build desde la API de GitHub | Deploy automático por defecto | Las métricas serían del commit anterior; requiere token de GitHub en Vercel; condición de carrera con el CI |
| El CI hace commit del JSON de métricas | Sencillo de leer | Commits automáticos que ensucian el historial que justamente se exhibe; bucles de CI |

## 4. Consecuencias y Plan de Salida
- **Positivas:** nada llega a producción sin tests en verde; las métricas mostradas son verificables (enlace al run del CI).
- **Trade-offs aceptados:** el pipeline y la skill `/ship-release` de la suite (orientada a Cloudflare) deben adaptarse a Vercel.
- **Condición de revisión:** si el pipeline supera 10 min o la configuración de Lighthouse en CI se vuelve inestable → mover Lighthouse a un job posterior al deploy y mostrar las métricas de Lighthouse con un deploy de retraso.
