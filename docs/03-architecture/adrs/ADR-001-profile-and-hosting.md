# ADR-001: Perfil `mvp` (Next.js fullstack) desplegado en Vercel

- **Fecha:** 2026-12-19
- **Estado:** Aceptado (hosting elegido por el usuario el 2026-12-19)

## 1. Contexto
El PRD pide una web-CV mayormente estática (E-01, E-02) con dos endpoints de IA (E-03 "Ask my CV" en streaming y E-04 Job Fit), con un apetito de un fin de semana y un presupuesto de 0 USD de infraestructura (la API de Claude aparte). El default de la suite es Next.js en Cloudflare Pages/Workers con `@opennextjs/cloudflare`; el usuario eligió Vercel.

## 2. Decisión
- **Perfil `mvp`:** un único proyecto Next.js (App Router, TypeScript `strict`), con módulos de dominio en `src/modules/<dominio>/{domain,application,infrastructure}`.
- **Hosting:** Vercel, plan **Hobby**. Uso personal no comercial: el sitio es el CV de una persona, sin venta ni anuncios.
- **Renderizado:** páginas del CV y `/privacy` **estáticas** (SSG en build); dos Route Handlers dinámicos con runtime Node.js (`/api/ask` en streaming y `/api/job-fit`), con `maxDuration` explícito por ruta.
- **Versión de Next.js:** la estable vigente al crear el proyecto, verificada con Context7 o npm en ese momento (no se fija de memoria aquí).

## 3. Alternativas Evaluadas
| Opción | Ventajas | Desventajas / Riesgos |
| :--- | :--- | :--- |
| **Next.js en Vercel (elegida)** | Integración nativa con Next.js (cero adaptadores); streaming en Route Handlers sin configuración extra; previews por PR; plan gratuito suficiente para el tráfico esperado (decenas de visitas) | Hobby está limitado a uso no comercial; dependencia de un proveedor. Los límites de duración de funciones del plan Hobby **se verifican en la documentación de Vercel durante la implementación**, porque condicionan el `maxDuration` de `/api/job-fit` (p95 objetivo < 15 s) |
| Next.js en Cloudflare Workers (default de la suite) | Edge global, coste 0 | Adaptador OpenNext como capa extra que depurar en un fin de semana; límite de CPU del tier gratuito, que hay que vigilar con SDKs pesados; contradice la decisión del usuario |
| Sitio estático (Astro o HTML) + funciones aparte | Mínima superficie | Dos piezas y dos deploys para dos endpoints; peor como vitrina del stack habitual del usuario (Next.js/TypeScript) |
| Perfil `monorepo` (Next.js + NestJS) | — | Sin requisito que lo justifique (no hay workers persistentes, WebSockets ni varios clientes). Sobre-ingeniería: descartado |

## 4. Consecuencias y Plan de Salida
- **Positivas:** un solo deploy; contenido estático con LCP bajo; el código de IA queda aislado en dos rutas.
- **Trade-offs aceptados:** acoplamiento a Vercel en el despliegue (el código no usa APIs propietarias de Vercel, así que es portable); `AGENTS.md` debe actualizarse (hosting: Vercel).
- **Condición de revisión:** si el sitio pasa a tener uso comercial (consultoría o venta), si los límites de Hobby rompen el p95 de Job Fit o si el tráfico supera el plan gratuito → migrar a Cloudflare con OpenNext o a Vercel Pro.
