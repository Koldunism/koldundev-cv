# Constitución del Proyecto: koldundev-cv

## 1. Propósito y Perfil
- **Descripción:** Web-CV en inglés de Juan Gabriel Palermo (Software & Product Engineer, AI-first) que demuestra en vez de afirmar: "Ask my CV" (IA con citas), Job Fit (requisito → evidencia o carencia honesta) y "How this was built" (proceso y métricas reales de CI). La web **es** el CV; no hay PDF descargable.
- **Perfil arquitectónico:** mvp (`mvp` = Next.js Fullstack | `monorepo` = Next.js + NestJS + packages/shared)
- **Almacenamiento activo:** contenido del CV versionado en el repo (Zod en build); PostgreSQL en Neon + Drizzle solo para el log de preguntas y el límite de peticiones. **Sin Better Auth: no hay cuentas** (ADR-002, ADR-003).
- **Hosting objetivo:** Vercel Hobby, con producción desplegada solo desde GitHub Actions (ADR-001, ADR-007).

## 2. Comandos Deterministas del Repositorio
```powershell
pnpm install              # Instalar dependencias
pnpm dev                  # Levantar entorno local
pnpm typecheck            # Verificar tipos (tsc --noEmit)
pnpm lint                 # Biome check
pnpm test                 # Tests unitarios e integración (Vitest)
pnpm test:e2e             # Tests E2E (Playwright)
pnpm build                # Build de producción
pnpm db:generate          # Generar migración SQL con Drizzle Kit
pnpm db:migrate           # Aplicar migraciones vía DIRECT_URL
```

## 3. Mapa de Artefactos Fuente de Verdad
- Estado vivo de sesión: `docs/HANDOFF.md`
- Idea y mercado: `docs/01-discovery/idea-brief.md`, `market-research.md`, `PRD.md`
- UX y Design System: `docs/02-ux/user-flows.md`, `docs/02-ux/DESIGN.md`
- Arquitectura y ADRs: `docs/03-architecture/system-design.md`, `docs/03-architecture/adrs/`
- Historias y tareas: `docs/04-specs/stories/`, `docs/04-specs/tasks/`
- Plantillas de documentos: `assets/` de cada skill (`.claude/skills/<skill>/assets/*.template.md`)

## 4. Restricciones Específicas de Este Producto
- **Fuente de verdad única del CV:** `src/modules/profile/content/`. Web, Ask y Job Fit leen solo de ahí; prohibido duplicar datos del CV en componentes o prompts.
- **Hechos del CV confirmados por el owner:** título "Software & Product Engineer · AI-first"; 7+ años; UTN **no completada**; inglés **C1**; máster en desarrollo asistido por IA en curso (hasta 03/2027); **sin certificación de AWS**; Codem Ipsum = estudio freelance cofundado (solapamiento legítimo); UBIX empezó como freelance antes de dejar Santander; **nunca publicar el teléfono**.
- **IA:** la IA habla del owner en tercera persona y nunca se hace pasar por él; solo afirma lo que está en la fuente de verdad, con citas; batería adversarial al 100% como compuerta de CI (ADR-004).
- **Privacidad:** sin IP en claro (HMAC con sal diaria); preguntas guardadas como máximo 90 días; el texto de las descripciones de puesto nunca se guarda; PostHog sin cookies y sin PII (ADR-006).
- **Integraciones activas:** API de Claude (Opus 5.5, `effort: "low"`), Neon, PostHog Cloud UE (sin cookies), Vercel y GitHub Actions. Sin emails transaccionales (no Resend).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
