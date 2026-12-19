# Plan de Tareas Atómicas — E-01 US-06: Páginas 404 y de error en el estilo del documento

- **Historia fuente:** `docs/04-specs/stories/e01-cv-core.md` §US-06 · Issue #7
- **Arquitectura fuente:** `system-design.md` §2 (rutas `not-found` / `error`)

## 1. Mapa de Archivos
| Archivo | Acción | Responsabilidad única |
| :--- | :--- | :--- |
| `src/app/not-found.tsx` | Crear | "§404 — This section doesn't exist." + "→ Back to the document" |
| `src/app/error.tsx` | Crear | Error boundary de cliente sin detalles internos |
| `src/app/global-error.tsx` | Crear | Fallback si falla el layout raíz (mismo copy, estilos en línea mínimos) |
| `tests/e2e/error-pages.spec.ts` | Crear | E2E |

## 2. Grafo de Dependencias
Una sola tarea. Depende de E01-US02-T01 (tokens) y E01-US05-T01 (enlaces de contacto).

## 3. Tareas Atómicas

### E01-US06-T01: Crear las páginas 404 y de error sin fuga de información
- **Modelo:** `[Sonnet]` · **Skill:** `/ui-builder` · **Depende de:** E01-US02-T01, E01-US05-T01
- **Archivos:** los 4 de la tabla
- **Especificación:** `error.tsx` recibe `{ error, retry }` (Next 16.2+: `retry()` vuelve a pedir y renderizar los hijos del boundary; `reset()` solo los vuelve a renderizar) y **no** renderiza `error.message`, `error.digest` ni `error.stack`. Botón [Reload] → `retry()`; enlaces Email y LinkedIn desde `ContactActions`. Un único `h1` en cada página. Para probar el boundary: ruta de test `src/app/e2e-boom/page.tsx` (una carpeta con `_` inicial es privada y no enruta) que lanza en cliente, excluida del build de producción con `notFound()` si `process.env.E2E !== '1'`.
- **Tests obligatorios (E2E):**
  - [ ] `GET /no-existe` → HTTP 404 y el copy exacto con enlace a `/`
  - [ ] `/e2e-boom` (con `E2E=1`) → "Something broke on this page." y [Reload]
  - [ ] El HTML de ambas páginas no contiene `at `, `/src/`, `node_modules`, `Error:` ni nombres de variables de entorno
  - [ ] En producción (`E2E` sin definir) `/e2e-boom` devuelve 404 (test que arranca un segundo servidor sin `E2E`)
- **Verificación (PowerShell):** `pnpm build; if ($?) { pnpm playwright test tests/e2e/error-pages.spec.ts }`

## 4. Review Focus (Top 5 Modos de Fallo)
| # | Riesgo probable | Test / Verificación que lo atrapa |
| :--- | :--- | :--- |
| 1 | `error.message` visible (fuga de detalles internos) | E2E de cadenas prohibidas |
| 2 | La 404 devuelve 200 (soft 404) | E2E de status |
| 3 | La ruta de prueba `/__e2e/boom` llega a producción | E2E sin `E2E=1` → 404 |
| 4 | `global-error.tsx` depende del layout que falló | Revisión: no importa el layout ni fuentes |
| 5 | Dos `h1` en la página de error | E2E cuenta `h1` = 1 |
