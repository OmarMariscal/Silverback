# Entorno Postman / Thunder Client — Sprint 03 (`BE-04`)

## 1. Cómo funciona la autenticación mock en desarrollo (`JwtAuthGuard`)

En [`backend/src/core/guards/jwt.guard.ts`](../../../../backend/src/core/guards/jwt.guard.ts), la validación real de `Authorization: Bearer` está comentada hasta el Sprint 4. En desarrollo (`NODE_ENV !== 'production'`), el backend autentica mediante **headers mock**:

| Header | Requerido | Descripción |
| :--- | :---: | :--- |
| `x-mock-role` | **Sí** | `CONTRALOR`, `JEFA`, `AUDITOR` o `ADMIN`. |
| `x-mock-user-id` | Recomendado | UUID del usuario sembrado en `seed.ts`. Si se omite, `JwtAuthGuard` usa el UUID por defecto del rol (`CONTRALOR` → CUCEI, `JEFA` → `JEFA_1`). |
| `x-mock-centro` | Opcional | UUID del centro para `CONTRALOR`/`AUDITOR`. Para `JEFA`, el guard asigna `centro_id: null` automáticamente. |
| `Authorization` | Para Prism | `Bearer dev-mock-token` (requerido si apuntas `baseUrl` a Stoplight Prism `:4010`). |

> **Importante:** Enviar solo `Authorization: Bearer ...` contra `http://localhost:3000/api/v1` sin `x-mock-role` devuelve `401 Unauthorized`.

---

## 2. Identidades listas para alternar en 1 clic

Importa los 3 archivos `.postman_environment.json` y la colección `silverback-sprint03-supervision.postman_collection.json` en **Postman** o **Thunder Client**:

| Environment | `x-mock-role` | `x-mock-user-id` | Centros bajo jurisdicción |
| :--- | :--- | :--- | :--- |
| **`CONTRALOR (CUCEI)`** | `CONTRALOR` | `a8f99f0d-c949-4feb-b849-44a5305e2f45` | `CUCEI` |
| **`JEFA_1`** | `JEFA` | `11111111-1111-4111-8111-111111111111` | `CUCEI`, `CUVALLES`, `CUCS` |
| **`JEFA_2`** | `JEFA` | `11111111-1111-4111-8111-111111111112` | `CUCEA`, `CUCSH`, `CUTONALA` |

---

## 3. UUIDs deterministas sembrados (`seed.ts`)

| Caso | Subactividad UUID | Entrega activa / clave | Centro / Jefa |
| :--- | :--- | :--- | :--- |
| **Caso (a)** `AUDITORIA` V1 `EN_REVISION` (limpia) | `4a000001-0001-4000-8000-000000000001` | `e1000001-0001-4000-8000-000000000001` | `CUCEI` / `JEFA_1` |
| **Caso (b)** `AUDITORIA` V3 `EN_REVISION` (V1+V2 inmutables) | `3fa85f64-5717-4562-b3fc-2c963f66afa6` | V3: `e3333333-aaaa-4bbb-8ccc-dddddddddddd` | `CUCEI` / `JEFA_1` |
| **Caso (c)** `REVISION` V1 `EN_REVISION` (limpia) | `4a000003-0003-4000-8000-000000000003` | `e1000000-aaaa-4bbb-8ccc-dddddddddddd` | `CUCEI` / `JEFA_1` |
| **Caso (d)** `AUDITORIA` `CONCLUIDA` con salvedades | `4a000004-0004-4000-8000-000000000004` | V2: `e4000004-0002-4000-8000-000000000002` | `CUCEI` / `JEFA_1` |
| **Rezago** `CUCEI` 2025 `EN_REVISION` V2 | `4a000005-0005-4000-8000-000000000005` | V2: `e5000005-0002-4000-8000-000000000002` | `CUCEI` / `JEFA_1` |
| **`JEFA_2`** `CUCEA` `AUDITORIA` V2 `EN_REVISION` | `4b000001-0001-4000-8000-000000000001` | V2: `e2000001-0002-4000-8000-000000000002` | `CUCEA` / `JEFA_2` |
| **`JEFA_2`** `CUCEA` `CONCLUIDA` con salvedades | `4b000002-0002-4000-8000-000000000002` | V2: `e2000002-0002-4000-8000-000000000002` | `CUCEA` / `JEFA_2` |

### Prueba rápida de aislamiento IDOR Multi-Jefa (`403 ACCESO_DENEGADO`)
1. Selecciona el environment **`JEFA_2`** y ejecuta `GET Vista Supervisión — Caso (b) AUDITORIA V3` → debe responder **`403 Forbidden` (`ACCESO_DENEGADO`)**.
2. Selecciona **`JEFA_1`** y ejecuta `GET Vista Supervisión — Caso JEFA_2 (CUCEA V2)` → debe responder **`403 Forbidden` (`ACCESO_DENEGADO`)**.
3. Selecciona **`CONTRALOR (CUCEI)`** y ejecuta cualquier `GET vista-supervision` o `POST dictamen/*` → debe responder **`403 Forbidden` (`ROL INVALIDO`)**.
