# Plan de Tareas Atómicas — E-01 US-05: Contacto, pie de página e impresión

- **Historia fuente:** `docs/04-specs/stories/e01-cv-core.md` §US-05 · Issue #6
- **Arquitectura fuente:** `system-design.md` §5 (contacto por `mailto:`), A-03 (email ensamblado en cliente)

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/app/(cv)/_lib/email.ts` | Crear | `assembleEmail(parts)`, `obfuscatedEmail(parts)`, `mailtoHref(email)` |
| `src/app/(cv)/_lib/email.spec.ts` | Crear | Tests unitarios |
| `src/app/(cv)/_components/contact-actions.tsx` | Crear | Client Component: Email, Copy email, LinkedIn, `contact_clicked` |
| `src/app/(cv)/_components/doc-footer.tsx` | Crear | Pie con contacto y `rev` |
| `src/app/print.css` | Crear | `@media print` |
| `src/app/layout.tsx` | Modificar | Importar `print.css` |
| `tests/e2e/contact.spec.ts`, `tests/e2e/print.spec.ts` | Crear | E2E |

## 2. Grafo de Dependencias
```mermaid
graph LR
  T01[T01 Contacto] --> T02[T02 Impresión]
```
T01 depende de E01-US02-T03 y E01-US03-T02 (`track`).

## 3. Tareas Atómicas

### E01-US05-T01: Implementar las acciones de contacto con el email ensamblado en cliente
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E01-US02-T03, E01-US03-T02
- **Archivos:** `email.ts`, `email.spec.ts`, `contact-actions.tsx`, `doc-footer.tsx`, `contact.spec.ts`
- **Especificación:**
  - Entrada: `CvView.emailParts { user, domain }`. Servidor y `<noscript>`: `obfuscatedEmail` → "koldundev [at] gmail [dot] com". Cliente: `assembleEmail` tras montar.
  - "Email": `mailto:<email>?subject=Your%20CV%20%E2%80%94%20let%27s%20talk` ("Your CV — let's talk").
  - "Copy email": `navigator.clipboard.writeText`; éxito → "Copied ✓" 2 s en `role="status"` (un solo temporizador que se reinicia); rechazo → "Couldn't copy — select the address above" y el email visible como texto seleccionable.
  - "LinkedIn": `href` de `CvView`, `target="_blank" rel="noopener noreferrer"`.
  - `track('contact_clicked', { channel: 'email' | 'linkedin' })`; Copy cuenta como `email`.
- **Tests obligatorios:**
  - [ ] Unit: `obfuscatedEmail`, `mailtoHref` (asunto codificado exacto)
  - [ ] E2E: el HTML servido no contiene `@gmail.com` literal
  - [ ] E2E: `href` de Email empieza por `mailto:` y lleva el asunto
  - [ ] E2E con permiso de portapapeles concedido → "Copied ✓" y desaparece a los 2 s; 3 clics seguidos → un solo mensaje
  - [ ] E2E con `writeText` rechazado (stub) → mensaje de fallo + email visible
  - [ ] E2E: LinkedIn con `target` y `rel` exactos
- **Verificación (PowerShell):** `pnpm vitest run "src/app/(cv)/_lib/email.spec.ts"; if ($?) { pnpm build }; if ($?) { pnpm playwright test tests/e2e/contact.spec.ts }`

### E01-US05-T02: Añadir la hoja de impresión del documento completo
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E01-US05-T01, E01-US03-T01
- **Archivos:** `print.css`, `layout.tsx` (modificar), `print.spec.ts`
- **Especificación:** en `@media print`: ocultar AskPanel, ViewToggle, TimezoneWidget y CTAs (`[data-print="hide"]`); mostrar la vista deep aunque esté `hidden` en pantalla; tinta `#000` sobre blanco; enlaces de contacto con su URL como texto (`a[data-print-url]::after { content: attr(href) }`); sin cortes dentro de un ítem de experiencia (`break-inside: avoid`).
- **Tests obligatorios (E2E con `page.emulateMedia({ media: 'print' })`):**
  - [ ] Controles interactivos no visibles
  - [ ] `#exp-santander` visible aunque la vista activa sea summary
  - [ ] La URL de LinkedIn aparece como texto
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/print.spec.ts }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | El email literal queda en el HTML o en el payload RSC (A-03) | E2E: HTML sin `@gmail.com` |
| 2 | Temporizadores apilados en "Copy email" | E2E de 3 clics |
| 3 | `target="_blank"` sin `noopener` | E2E de LinkedIn |
| 4 | La impresión sale con la vista summary o con controles | `print.spec.ts` |
| 5 | Error no capturado si el portapapeles no existe (HTTP o navegador viejo) | E2E con rechazo; `navigator.clipboard?.` |
