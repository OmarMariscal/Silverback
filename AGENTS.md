# AGENTS.md — Guía Operativa para Agentes de IA y Colaboradores (Silverback)

Este archivo es el **punto de entrada obligatorio** para cualquier agente de IA o desarrollador que trabaje en el repositorio de **Silverback** (Sistema Integral de Gestión y Auditoría). Mantén este archivo ligero: la documentación profunda vive en `docs/`.

---

## 1. Mapa de Contexto (Leer en este orden antes de modificar código)

1. **Dominio y reglas institucionales:** `docs/architecture/01-dominio-y-lenguaje-ubicuo.md`
2. **Arquitectura Backend e Infraestructura:** `docs/architecture/02-arquitectura-del-sistema.md`
3. **Estándares de ingeniería y flujo SDD:** `docs/architecture/03-estandares-y-flujo-sdd.md`
4. **Decisiones arquitectónicas (ADRs):** `docs/architecture/04-decisiones-arquitectonicas-adr.md`
5. **Arquitectura Frontend (Next.js / Zustand / UI):** `docs/architecture/05-arquitectura-frontend.md`
6. **Guía operativa Git + Docker:** `CONTRIBUTING.md`
7. **Contrato vivo de la API:** `backend/openapi-spec.json`
8. **Sprint activo (Spec-Driven Development):** `docs/sprints/<NN-nombre-sprint>/` (`spec.md`, `openapi.yaml`, `backlog.md`, `mocks/`)

---

## 2. Reglas Inquebrantables del Repositorio

### Backend (`backend/`)
- **Clean Architecture / DDD estricta:**
  - `src/domain/` es **TypeScript puro**. Prohibido importar `@nestjs/*`, `@prisma/client` o SDKs externos dentro de `domain/`.
  - Toda regla de negocio, transición de estado e invariante debe vivir en entidades o servicios de dominio (`SubactividadEntity`, `ActividadEntity`, `PoaEntity`, `CalculadoraKpiService`, `SemaforoService`), nunca en controladores ni repositorios Prisma.
  - Los endpoints de mutación multi-tabla deben ejecutarse dentro de `IUnitOfWork` (`unitOfWork.ejecutarTransaccion`).
  - Los repositorios de lectura (`*-query.repository.ts`) proyectan datos ligeros (`select` explícito); los de escritura (`*.repository.ts`) reconstruyen y persisten agregados completos.
- **Seguridad y aislamiento Multi-Tenant / Multi-Jefa (IDOR):**
  - Nunca confíes únicamente en el JWT o en el rol. Toda lectura o mutación debe validar pertenencia al **Centro Universitario** (`CONTRALOR`), asignación a la **Actividad** (`AUDITOR`) o jurisdicción de la **Jefatura** (`JEFA`).
  - En NestJS, `@RequirePermissions(...)` evalúa permisos con lógica `OR`.
- **Inmutabilidad histórica:**
  - Jamás ejecutar `UPDATE` ni `DELETE` sobre una `EntregaSubActividad` dictaminada, sus `Observacion[]` ni sus `Evidencia[]` en estado `ENVIADO`.
- **Almacenamiento S3 / SeaweedFS:**
  - Todo acceso a objetos pasa por `IStoragePort` (`S3StorageAdapter`), nunca por llamadas directas al SDK desde servicios de negocio.
  - Las subidas desde el navegador usan `PUT` con binario crudo (`File`/`Blob`) y `Content-Type` exacto (nunca `multipart/form-data`).
- **Contratos OpenAPI / Swagger:**
  - Todo campo `string | null` en DTOs de NestJS debe anotarse con `@ApiProperty({ type: String, nullable: true })` para evitar que Swagger exporte `type: object`.
  - Payloads JSON usan estrictamente `snake_case`; parámetros de ruta (`:subActividadId`, `:actividadId`) usan `camelCase`.

### Frontend (`frontend/`)
- **Frontera estricta FE-UI vs. FE-BFF:**
  - Los componentes en `src/components/**` son presentacionales puros: reciben props tipadas desde `src/types/*-contratos.ts` y **nunca** importan Axios ni llaman a `services/`.
  - La capa `services/*.service.ts`, `services/*.adapter.ts`, `store/*.store.ts` y `hooks/` administra acceso HTTP, adaptación `snake_case → camelCase` y estado.
- **React 19 + Zustand 5:**
  - Prohibido construir nuevos objetos/arreglos o callbacks dentro de selectores o *computed getters* de Zustand. Ejecutar adapters en hooks conectores con `useMemo` sobre selectores atómicos.
- **Contract-First y manejo de errores:**
  - Consumir tipos generados desde `docs/sprints/<sprint>/openapi.yaml` (`src/types/generated/`) y usar el normalizador central de `src/services/api.ts` para reaccionar explícitamente a `400`, `403` y `409` (`violationCode`, `detalles`).
- **Rutas por rol:** Crear nuevas pantallas bajo `src/app/(dashboard)/jefa/...` o `src/app/(dashboard)/contralor/...` (no ampliar la ruta heredada `[perfil]`).

### Transversal (Backend + Frontend)
- **TypeScript estricto:** Prohibido usar `any` o asignaciones inseguras.
- **Requisitos regionales:** Backend persiste/serializa en **ISO 8601 UTC**; Frontend formatea estrictamente en **`DD/MM/AAAA`** y zona horaria **`GMT-6` (`America/Mexico_City`)** desde `src/lib/date-formatter.ts`.
- **Semántica obligatoria por tipo:** `AUDITORIA` → **Observación / Observaciones (`Obs`)**; `REVISION` → **Recomendación / Recomendaciones (`Rec`)**.

---

## 3. Flujo de Trabajo para Agentes (Spec-Driven Development)

Cuando se te asigne una tarjeta del backlog (ej. `BE-03`, `FE-BFF-02`, `FE-UI-02`):
1. Lee la tarjeta exacta en `docs/sprints/<sprint>/backlog.md`, las reglas en `spec.md`, el contrato en `openapi.yaml` y (si es Frontend) los prototipos en `mocks/`.
2. **No modifiques archivos fuera del alcance de tu tarjeta** (la separación por tracks evita conflictos de merge entre los 4 integrantes).
3. Antes de dar por terminada una tarea, verifica que compilen y pasen los checks del workspace afectado:
   ```bash
   # Backend:
   npm --prefix backend run lint && npm --prefix backend run build && npm --prefix backend run test

   # Frontend:
   npm --prefix frontend run lint && npm --prefix frontend run build
   ```
4. No inventes campos, enums ni códigos de error fuera de `openapi.yaml` o `CodigoDeViolacion`. Si detectas una ambigüedad en la especificación, repórtala explícitamente antes de asumir comportamiento.

---

## 4. Comandos Esenciales (Entorno Local con Docker)

```bash
# Levantar entorno base (PostgreSQL 15 + SeaweedFS + Backend + Frontend)
docker compose up -d

# Levantar Mock Server Contract-First (Stoplight Prism en http://localhost:4010)
docker compose --profile mock up -d api_mock

# Migraciones y seed dentro del contenedor backend
docker exec -it silverback_api_dev sh -c "npx prisma migrate dev && npx prisma generate && npx prisma db seed"

# Pruebas unitarias en backend/
npm --prefix backend test
```
