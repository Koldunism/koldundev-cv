@AGENTS.md

## Claude Code en este proyecto
- **Skills de la suite:** `.claude/skills/` (lista con `/skills`, invoca con `/<skill>`). Flujo por fases: `/idea-forge` → `/market-scout` → `/prd-architect` → `/ux-system` → `/arch-blueprint` → `/story-refiner` → `/task-decomposer` → `/project-scaffold` (repo sin código) → `/db-modeler` · `/api-builder` · `/ui-builder` → `/qa-verifier` → `/code-auditor` → `/sec-shield` → `/ship-release` → `/prod-triage`. Continuidad: `/session-handoff`.
- **Reglas contextuales:** `.claude/rules/` (se cargan por `paths:` al tocar archivos que coinciden).
- **MCP del proyecto:** `.mcp.json`. Activo: `playwright`. `neon-dev` se activa solo si `NEON_DEV_API_KEY` estaba definida al inicializar. Desactivados hasta su fase: `penpot` (UX) y `posthog-readonly` (producción): muévelos de `disabledMcpjsonServers` a `enabledMcpjsonServers` en `.claude/settings.local.json` y reinicia Claude Code.
- **Preferencias personales no versionadas:** `CLAUDE.local.md` (ignorado por Git).
