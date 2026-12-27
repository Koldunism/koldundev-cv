# ADR-005: Control de abuso y coste — límite de peticiones en Postgres, presupuesto diario global y tope de gasto en la consola

- **Fecha:** 2026-12-19
- **Estado:** Aceptado

## 1. Contexto
Los endpoints de IA son públicos (ADR-003). El supuesto fatal #2 (gasto descontrolado) es "Alto". PRD §6: 10 preguntas cada 10 min y 3 Job Fit por hora por IP, más un tope global diario.

## 2. Decisión
Tres capas, de la más cercana a la más externa:
1. **Límite por visitante (aplicación):**
   - Clave = `HMAC-SHA256(ip, RATE_LIMIT_SECRET ‖ fecha UTC)`. La sal rota a diario y la IP nunca se guarda en claro. En IPv6 se usa la red /64 y no la dirección: una sola conexión dispone de una /64 entera.
   - Ventana fija sobre `rate_limit_buckets` con `INSERT … ON CONFLICT (key) DO UPDATE SET count = count + 1 RETURNING count` (atómico).
   - Límites: `ask` 10 cada 10 min; `job_fit` 3 por hora.
   - Al superarlos: `429` con `retryAfterSec`, que la UI convierte en la cuenta atrás de `user-flows` §F2/§F3.
2. **Presupuesto global diario (aplicación):**
   - Contador `global:YYYY-MM-DD` de llamadas al LLM. Al superar el umbral configurable (`DAILY_LLM_CALL_CAP`, inicial 300): `503 BudgetExhausted` y el copy de "Ask is resting for today".
   - Las filas caducadas se borran de forma oportunista.
3. **Tope de gasto mensual (proveedor):** límite de gasto en la consola de Anthropic. **Paso manual del owner** (criterio de lanzamiento del PRD). Hasta 10 USD/mes.
4. **Límites de tamaño:** Zod (pregunta ≤ 500, descripción de puesto 200–6 000, historial ≤ 10 turnos), más `max_tokens` acotado por ruta (Ask ≈ 1 024, Job Fit ≈ 4 096; se ajustan con las evals).

## 3. Alternativas Evaluadas
| Opción | Ventajas | Desventajas / Riesgos |
| :--- | :--- | :--- |
| **Postgres en Neon + tope en la consola (elegida)** | Reutiliza la base de datos ya decidida (ADR-002); cero proveedores nuevos; atómico | +1 viaje a la base de datos por petición (≈ decenas de ms) |
| Redis gestionado (Upstash) | Diseñado para esto | Otro proveedor y otro secreto para un volumen ínfimo |
| Firewall o límites de la plataforma de hosting | Sin código | Disponibilidad y configuración en el plan Hobby **no verificadas**; menos control sobre el copy y la cuenta atrás de la UI |
| Solo el tope de la consola | Trivial | Un atacante agota el mes en minutos y deja el sitio sin IA para los entrevistadores reales |

## 4. Consecuencias y Plan de Salida
- **Positivas:** el peor caso diario está acotado por `DAILY_LLM_CALL_CAP` × coste por llamada; el peor caso mensual, por el tope de la consola.
- **Trade-offs aceptados:** detrás de una NAT compartida (una oficina), varios entrevistadores comparten el límite; con 10 preguntas cada 10 min es aceptable.
- **Condición de revisión:** igual que ADR-003 (más del 20% de `chat_rate_limited` o gasto anómalo) → Turnstile o enlaces con token.
