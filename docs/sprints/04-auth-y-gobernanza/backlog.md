# Sprint 04 — Arquitectura de Implementación, Paralelización y Backlog Kanban (`backlog.md`)

**Sprint:** `04-auth-y-gobernanza` (`US_08`–`US_13`)  
**Equipo:** 4 integrantes en paralelo — **BE-1** (Fase 0 `SETUP-01`/`SETUP-02`, Auth, Sesiones, Invitaciones y Gestión de Personal), **BE-2** (Gobernanza Transversal, Refactor de Módulos, Centros Global, GC, Seeds/Bootstrap, E2E y CI), **FE-BFF** (Contrato OpenAPI, Cookies/Middleware, Stores y Páginas), **FE-UI** (Componentes Presentacionales Puros y Modales).  
**Documentación requerida previa:** `AGENTS.md`, `docs/architecture/01`–`05`, `./spec.md`, `./openapi.yaml` y `./mocks/01`–`07`.

---

## 1. Mapa de Propiedad de Archivos (Cero Conflictos de Merge)

Ningún track debe modificar archivos asignados a otro track en paralelo. Si un archivo aparece en Fase 0 (`SETUP-01` / `SETUP-02`), se congela en `develop` antes de abrir las ramas paralelas.

### Infraestructura, Documentación, Docker y Prisma
```text
Silverback/
├── AGENTS.md                                                    # [SETUP-01] Reglas SDD Sprint 04 (ScopeSeguridadPrisma, HttpOnly, IMailPort, Mailpit)
├── docker-compose.yml                                           # [SETUP-01] +Mailpit (:1025/:8025), default Prism a sprint 04, vars SMTP/JWT/CORS
├── .github/workflows/ci.yml                                     # [BE-08] Quality Gates: postgres:15-alpine, lint, test, test:e2e, build
├── docs/
│   ├── architecture/01..05-*.md                                 # [SETUP-01] Sincronización de dominio, seguridad, ADR-008..011 y frontend auth
│   └── sprints/04-auth-y-gobernanza/                            # [SETUP-01] spec.md, openapi.yaml, backlog.md, mocks/01..07
├── backend/
│   ├── Dockerfile & Dockerfile.dev                              # [SETUP-01] node:20-alpine -> node:24-alpine
│   ├── package.json                                             # [SETUP-01] +@nestjs/jwt, cookie-parser, @nestjs/throttler, nodemailer, script prisma:bootstrap
│   ├── .env.example                                             # [SETUP-01] Variables JWT, TTLs, SMTP, CORS, ALLOWED_EMAIL_DOMAINS, BOOTSTRAP_ADMIN_*
│   └── prisma/
│       ├── schema.prisma                                        # [SETUP-01] Esquema objetivo Sprint 04 (Bloques 1, 3, 4 y 5)
│       ├── migrations/<ts>_sprint_04_auth_y_gobernanza/         # [SETUP-01] Migración SQL expand -> backfill -> constrain -> contract
│       ├── seed.ts                                              # [BE-04] Escenarios Multi-Jefa, bcrypt real, centro vacante, sin centro, inactivo, invitaciones
│       └── bootstrap.ts                                         # [BE-04 - NUEVO] Bootstrap idempotente de producción/piloto (CONTRALOR_GENERAL + estructura banco)
└── frontend/
    ├── Dockerfile & Dockerfile.dev                              # [SETUP-01] node:20-alpine -> node:24-alpine
    ├── package.json                                             # [SETUP-01] @types/node -> ^24
    └── next.config.ts                                           # [FE-BFF-01] export default nextConfig + ALLOWED_DEV_ORIGINS por .env
```

### Backend (`backend/src/` y `backend/test/`)
```text
backend/src/
├── main.ts                                                      # [BE-02] cookieParser(), CORS con credentials:true y CORS_ALLOWED_ORIGINS, Swagger cookie+bearer
├── app.module.ts                                                # [BE-02/BE-03] ThrottlerModule, MailModule, BitacoraModule, PersonalModule
├── prisma/
│   ├── prisma.module.ts                                         # [SETUP-02] Exportar ScopeSeguridadPrisma
│   └── scope-seguridad.prisma.ts                                # [SETUP-02 - NUEVO] whereCentroPermitido, wherePoaPermitido, whereActividadPermitida, wherePersonalDeJefa
├── domain/
│   ├── codigos/codigo-violado.enum.ts                           # [SETUP-02] Normalizar 4 códigos legados + nuevos códigos Auth/Personal/Centros
│   ├── roles/
│   │   ├── roles.enum.ts                                        # [SETUP-02] +CONTRALOR_GENERAL
│   │   ├── permisos.enum.ts                                     # [SETUP-02] +GESTIONAR_PERSONAL_JURISDICCION, GESTIONAR_CENTROS_UNIVERSITARIOS, GESTIONAR_JEFATURAS
│   │   └── permisos-por-rol.map.ts                              # [SETUP-02] Mapeo actualizado de 4 roles
│   ├── auth/                                                    # [BE-01 - NUEVO]
│   │   ├── politica-credenciales.util.ts                        # Normalización correo, ALLOWED_EMAIL_DOMAINS, política >=10 chars, enfriamiento 5 fallos/15m
│   │   └── politica-credenciales.util.spec.ts                   # Nivel 1
│   ├── personal/                                                # [BE-01 - NUEVO]
│   │   ├── invitacion.entity.ts                                 # Máquina de estados PENDIENTE/ACEPTADA/REVOCADA/EXPIRADA + jerarquía de roles
│   │   ├── invitacion.entity.spec.ts                            # Nivel 1
│   │   └── gestion-personal.domain-service.ts                   # Invariantes de traslado, intercambio A<->B, inhabilitación (>=10 chars) y reactivación
│   ├── poa/
│   │   ├── poa.entity.ts                                        # [BE-05] Autorización por centroId vigente e idUsuarioJefaCentro
│   │   └── poa-gobernanza.spec.ts                               # [BE-05 - NUEVO] Nivel 1
│   └── actividad/
│       ├── actividad.entity.ts                                  # [BE-05] Autorización por centroId + fix auditoresUsuariosIds
│       ├── subactividad.entity.ts                               # [BE-05] Autorización por centroId + enviadoPorUsuarioId en consolidarEntregaARevision
│       ├── entrega-subactividad.entity.ts                       # [BE-05] +enviadoPorUsuarioId
│       ├── interfaces/contexto-ejecucion-subactividad.interface.ts # [BE-05] +centroId (reemplaza dependencia de autoría del contralor)
│       └── subactividad-dictamen.spec.ts                        # [BE-05] Actualizar fixtures a contexto por centroId
├── core/
│   ├── decorators/
│   │   ├── allow-without-center.decorator.ts                    # [SETUP-02 - NUEVO] Permite /auth/* a usuarios activos con centro_id === null
│   │   └── usuario-actual.decorador.ts                          # [SETUP-02] Proyectar SesionUsuario completa + helper toContextoSeguridad()
│   ├── interfaces/
│   │   ├── sesion-usuario.interface.ts                          # [SETUP-02] SesionUsuario + ContextoSeguridadUsuario
│   │   ├── mail/mail-port.interface.ts                          # [SETUP-02 - NUEVO] IMailPort + MAIL_PORT_TOKEN
│   │   └── bitacora/bitacora-seguridad-port.interface.ts        # [SETUP-02 - NUEVO] IBitacoraSeguridadPort + BITACORA_SEGURIDAD_TOKEN
│   ├── filters/dominio-exception.filter.ts                      # [SETUP-02] Mapeo 401, 403, 409 y 429 + detalles
│   ├── mail/                                                    # [SETUP-02 - NUEVO] MailModule + SmtpMailAdapter (nodemailer -> Mailpit/SMTP)
│   ├── bitacora/                                                # [SETUP-02 - NUEVO] BitacoraModule + PrismaBitacoraSeguridadRepository
│   ├── guards/
│   │   ├── jwt.guard.ts                                         # [BE-02] Cookie sb_access_token + fallback Bearer + consulta BD en vivo + CSRF + retiro x-mock-*
│   │   └── jwt.guard.spec.ts                                    # [BE-02] Nivel 1 (5 escenarios de guard)
│   └── auth/                                                    # [BE-02] AuthController, AuthService, repositorios Prisma de sesión/recuperación/invitaciones, DTOs
└── modules/
    ├── personal/                                                # [BE-03 - NUEVO] PersonalController, PersonalService, repositorios CQRS, mappers y DTOs
    ├── poas/                                                    # [BE-05: includes/mappers] [BE-06: repo/query/service/controller]
    ├── dashboard/                                               # [BE-06] ScopeSeguridadPrisma + fix centro vacío
    ├── catalogo/                                                # [BE-06] ScopeSeguridadPrisma en obtenerCentros
    ├── auditores/                                               # [BE-06] Filtro centro_id + estado ACTIVO
    ├── actividades/                                             # [BE-05: includes/mappers] [BE-07: query repos, services, response mappers]
    ├── centros/                                                 # [BE-07] Gobernanza en :centroId/poa + endpoints CONTRALOR_GENERAL (GET/POST/PATCH)
    └── garbage-collector/garbage-collector.service.ts           # [BE-07] Purgar sesiones/tokens vencidos y marcar invitaciones expiradas

backend/test/
├── helpers/                                                     # [BE-08 - NUEVO] test-app.helper.ts, in-memory-mail.spy.ts, db-reset.helper.ts
├── auth-session.e2e-spec.ts                                     # [BE-08 - NUEVO] Nivel 2
├── invitaciones.e2e-spec.ts                                     # [BE-08 - NUEVO] Nivel 2
├── gobernanza-rotacion.e2e-spec.ts                              # [BE-08 - NUEVO] Nivel 2
└── centros-contralor-general.e2e-spec.ts                        # [BE-08 - NUEVO] Nivel 2
```

### Frontend (`frontend/src/`)
```text
frontend/src/
├── middleware.ts                                                # [FE-BFF-02 - NUEVO] Protección server-side por cookies + modo Prism dev
├── types/
│   ├── generated/auth-gobernanza.d.ts                           # [FE-BFF-01 - NUEVO] Generado con openapi-typescript
│   ├── roles.ts                                                 # [FE-BFF-01] Eliminar ADMIN -> CONTRALOR_GENERAL | JEFA | CONTRALOR | AUDITOR
│   ├── auth-api.ts & auth-contratos.ts                          # [FE-BFF-01 - NUEVO] Tipos API y Props limpias de Auth/Perfil/SinCentro
│   ├── personal-api.ts & personal-contratos.ts                  # [FE-BFF-01 - NUEVO] Tipos API y Props limpias de /jefa/usuarios y 8 modales
│   └── poa-api.ts / subactividades*-api.ts / *-contratos.ts     # [FE-BFF-04] contralor nullable + enviado_por aditivo
├── services/
│   ├── api.ts                                                   # [FE-BFF-01] withCredentials:true, X-Requested-With, cola single-flight refresh, retiro x-mock-*
│   ├── auth.service.ts                                          # [FE-BFF-02] Llamadas reales /auth/* (sin MOCK_SESSION ni localStorage)
│   ├── personal.service.ts & personal.adapter.ts                # [FE-BFF-03 - NUEVO] Llamadas /personal/* + transformación DD/MM/AAAA GMT-6
│   └── poa-supervision.adapter.ts / subactividades*.adapter.ts / actividades.adapter.ts # [FE-BFF-04] Fallbacks "Sin asignar" + enviadoPor
├── store/
│   ├── auth.store.ts                                            # [FE-BFF-02 - NUEVO] Hidratación vía /auth/me, acciones auth y reset global
│   ├── layout.store.ts                                          # [FE-BFF-02] Eliminar MOCK_SESSION; sincronizar desde auth.store
│   └── personal.store.ts                                        # [FE-BFF-03 - NUEVO] Solo estado serializable y acciones async
├── hooks/
│   └── use-gestion-personal.ts                                  # [FE-BFF-03 - NUEVO] Conector store + adapter con useMemo y selectores atómicos
├── modules/perfiles/
│   ├── role-menu.tsx                                            # [FE-BFF-02] Eliminar ADMIN; agregar ítem "Usuarios" (/jefa/usuarios) para JEFA
│   └── role-shell.tsx                                           # [FE-BFF-02] Guardia de sesión/centro -> /login o /sin-centro; conectar callbacks de HeaderPoa
├── components/
│   ├── ui/HeaderPoa.tsx                                         # [FE-UI-03] Evolución presentacional a dropdown de perfil (mock 07)
│   ├── auth/                                                    # [FE-UI-01 / FE-UI-02 - NUEVO] AuthSplitLayout, PasswordInputToggle, ChecklistPoliticaPassword,
│   │                                                            #   FormularioLogin, FormularioRecuperarPassword, FormularioRestablecerPassword,
│   │                                                            #   VistaActivarCuenta, VistaSinCentro, ModalCambiarPassword, ModalConfirmarLogoutGlobal
│   ├── personal/                                                # [FE-UI-04 / FE-UI-05 - NUEVO] ContenedorGestionPersonal, TarjetaCentroPersonal,
│   │                                                            #   TablaInvitacionesPendientes, PanelOtrosUsuarios + 8 modales de mock 06
│   └── subactividades/                                          # [FE-UI-03] Render de "Sin asignar" y "Enviado por" en InformacionPlantel y Vistas Históricas
└── app/
    ├── page.tsx                                                 # [FE-BFF-02] Resolver ruta inicial según auth.store (/login, /sin-centro o /{rol}/dashboard)
    ├── (auth)/                                                  # [FE-BFF-02] login/, recuperar-password/, restablecer-password/, invitacion/ (con replaceState)
    ├── sin-centro/page.tsx                                      # [FE-BFF-02 - NUEVO] Fuera de RoleShell
    └── (dashboard)/jefa/usuarios/page.tsx                       # [FE-BFF-03 - NUEVO] Ensamblaje de /jefa/usuarios
```

---

## 2. Grafo de Dependencias, Paralelización y *Merge Gates*

```text
[FASE 0 — BLOQUEANTE COMPARTIDO (BE-1)]
  SETUP-01 (Docs/AGENTS + Node 24 + Mailpit + Prisma SQL + OpenAPI/Mocks)
     │
     ├───────────────────────────────┬─────────────────────────────────────────┐
     ▼                               ▼                                         ▼
  SETUP-02 (Núcleo Backend — BE-1) FE-BFF-01 (Tipos OpenAPI + api.ts)    (Revisión mocks 01-07)
     │                               │
  ═══╪═══ MERGE GATE 1 ══════════════╪═══ MERGE GATE 2 (Props congeladas) ═════╡
     │                               │                                         │
     ├──────────────┐                ├──────────────┐                          ▼
     ▼              ▼                ▼              ▼                  FE-UI-01 (01+02)
  BE-01          BE-05           FE-BFF-02      FE-BFF-03              FE-UI-02 (03+04+05)
  (Dominio+N1)   (Entidades+N1)  (Auth+MW+Pgs)  (Personal Store+Pg)    FE-UI-03 (07+Hist)
     │              │                │              │                  FE-UI-04 (06 Base)
     ▼              ▼                ▼              │                  FE-UI-05 (06 Modales)
  BE-02          BE-06           FE-BFF-04          │                          │
  (Auth+Guard)   (Poa/Dash/Cat)  (Retrocompat)      │                          │
     │              │                │              │                          │
     ▼              ▼                └──────────────┴──────────────┬───────────┘
  BE-03          BE-07                                             │
  (Personal API) (Act/Cent/GC)                                     │
     │              │                                              │
  ═══╧══════════════╧═══ MERGE GATE 3 (Integración Backend) ═══════╡
                    │                                              │
                    ▼                                              ▼
                 BE-04 (Seed + Bootstrap + Postman — BE-2)  Integración E2E FE↔BE
                    │                                       (Apagar Prism -> NestJS :3000)
                    ▼
                 BE-08 (E2E Nivel 2 + CI — BE-2)
```

### Reglas de los 3 *Merge Gates*
- **Merge Gate 1 (`SETUP-01` + `SETUP-02` en `develop`, ambos liderados por BE-1):** Antes de este merge no se abren ramas de `BE-01..BE-08`. Garantiza que `schema.prisma`, `CodigoDeViolacion`, `SesionUsuario`, `ScopeSeguridadPrisma`, `IMailPort` y `IBitacoraSeguridadPort` sean idénticos para ambos devs de Backend y desbloquea rápido a todo el equipo.
- **Merge Gate 2 (`FE-BFF-01` en `develop`):** Publica `src/types/auth-contratos.ts` y `src/types/personal-contratos.ts` generados desde `./openapi.yaml`. A partir de aquí `FE-UI-01..05` avanzan 100 % en paralelo contra interfaces tipadas sin tocar servicios ni stores.
- **Merge Gate 3 (`BE-02`, `BE-03`, `BE-06`, `BE-07` en `develop`):** Desbloquea la ejecución completa de `BE-04` (`seed.ts` + `bootstrap.ts` + Postman), `BE-08` (suite E2E Nivel 2) y el cambio de Frontend desde Prism (`:4010`) hacia NestJS real (`:3000`).

---

## 3. Matriz Explícita de Retrocompatibilidad y Deuda Técnica

| Área afectada | Cambio exacto | Tarjeta responsable | Estrategia de retrocompatibilidad / mitigación |
| :--- | :--- | :---: | :--- |
| **`CodigoDeViolacion` (4 códigos con espacio)** | `'ESTADO INVALIDO'`, `'ROL INVALIDO'`, `'DATOS INSUFICIENTES'`, `'FECHA INVALIDA'` → `UPPER_SNAKE_CASE`. | `SETUP-02` + `FE-BFF-01` | Se busca en todo el monorepo cualquier comparación literal contra strings con espacio (Backend `.spec.ts` y Frontend `services/`/`store/`) y se actualiza en el mismo PR. |
| **Retiro de `x-mock-role` / `x-mock-user-id` y `localStorage`** | `JwtAuthGuard` deja de leer headers mock; `api.ts` elimina `MOCK_SESSION` y tokens en `localStorage`. | `BE-02` + `FE-BFF-01` | Se documenta el flujo con `seed.ts` (contraseñas reales), Mailpit (`:8025`) y Prism (`NEXT_PUBLIC_USE_MOCK_API=true` solo en `.env.local` de dev). |
| **`RolUsuario`: `ADMIN` → `CONTRALOR_GENERAL`** | Renombre en PostgreSQL vía `ALTER TYPE ... RENAME VALUE`, dominio y `frontend/src/types/roles.ts`. | `SETUP-01` + `SETUP-02` + `FE-BFF-01` | Migración no destructiva en PG; se eliminan referencias a `'ADMIN'` y `/admin/*` en `role-menu.tsx`, `role-shell.tsx` y `layout.store.ts`. |
| **`Poa.contralor` / `contralor_nombre` / `asignacion.contralor` nullable** | Pasan a `string \| null` u objeto `nullable: true` al soportar centros vacantes. | `BE-07` + `FE-BFF-04` + `FE-UI-03` | Adapters de Frontend normalizan `null` a `"Sin asignar"`; ningún componente crashea al leer propiedades de un titular ausente. |
| **`EntregaSubActividad.enviado_por`** | Campo aditivo `enviado_por: { id, nombre_completo } \| null` en `vista-supervision` y `versiones/:versionId`. | `BE-05` + `BE-07` + `FE-BFF-04` + `FE-UI-03` | Backfill SQL rellena entregas históricas desde `poa.contralor.usuario_id`; Frontend muestra la etiqueta solo si `enviadoPor` está presente. |
| **Fix `PoasController` (`presentar` y `cancelar-envio`)** | Agregar `@RequirePermissions(Permisos.GESTIONAR_TRABAJO_POA)` y `ParseUUIDPipe`. | `BE-06` | Mismo comportamiento funcional para Contralores; bloquea ahora en capa HTTP (`403`) antes de entrar al servicio. |
| **Fix `ActividadEntity` (`auditoresIds` vs `usuario_id`)** | `ActividadMapper` hidrata `auditoresUsuariosIds` y `puedeSerModificadaPor()` valida `centroId` + `auditoresUsuariosIds`. | `BE-05` | Corrige falso `403` latente para el rol `AUDITOR` sin alterar `auditoresIds` usados en persistencia. |
| **Fix `DashboardService` y `contarRezagosHistoricos`** | Leer centro del Contralor directo de sesión/BD (no de `payloads[0]`) y contar rezagos por `centro_id`. | `BE-06` | Elimina `"Sin centro"` cuando el POA `BORRADOR` está vacío y preserva rezagos del plantel tras rotación bienal. |
| **Node 24 + `bcrypt` en Alpine** | Subir los 4 `Dockerfile` a `node:24-alpine` y `@types/node` en frontend a `^24`. | `SETUP-01` | Verificar `npm ci` / compilación de `bcrypt` en `node:24-alpine` dentro del build Docker antes de fusionar `SETUP-01`. |

---

## 4. Tarjetas Kanban del Sprint

### Fase 0 — Infraestructura, Esquema y Núcleo Compartido (Día 1 — Liderada por BE-1)

#### `SETUP-01` — Paquete SDD, Node 24, Mailpit y Migración Prisma No Destructiva (`US_11`, `US_13`)
- **Responsable:** BE-1 *(revisa BE-2)* | **Depende de:** Ninguna | **Rama:** `chore/setup-01-infra-prisma-sprint-04`
- **Objetivo:** Fusionar en `develop` la documentación SDD actualizada, la infraestructura en Node 24 + Mailpit y la migración SQL de gobernanza/auth para desbloquear inmediatamente a Frontend (vía Prism) y a `SETUP-02`.
- **Archivos bajo propiedad:** `AGENTS.md`, `docs/architecture/01`–`05`, `docs/sprints/04-auth-y-gobernanza/*`, `docker-compose.yml`, `backend/Dockerfile`, `backend/Dockerfile.dev`, `frontend/Dockerfile`, `frontend/Dockerfile.dev`, `backend/package.json`, `frontend/package.json`, `backend/.env.example`, `backend/prisma/schema.prisma`, `backend/prisma/migrations/<ts>_sprint_04_auth_y_gobernanza/migration.sql`.
- **Checklist técnico:**
  - **Commit 1 (Documentación SDD):** Incorporar `docs/sprints/04-auth-y-gobernanza/` (`spec.md`, `openapi.yaml`, `backlog.md`, `mocks/01`–`07`) y actualizar `AGENTS.md` + `docs/architecture/01`–`05`.
  - **Commit 2 (Infraestructura y Prisma):**
    - Actualizar los 4 `Dockerfile` de `node:20-alpine` a `node:24-alpine` y `@types/node` en `frontend/package.json` a `^24`.
    - Instalar en `backend/`: `@nestjs/jwt`, `cookie-parser`, `@types/cookie-parser`, `@nestjs/throttler`, `nodemailer`, `@types/nodemailer` y agregar script `"prisma:bootstrap": "ts-node prisma/bootstrap.ts"`.
    - Agregar servicio `mailpit` (`axllent/mailpit:latest`, puertos `1025:1025` y `8025:8025`) en `docker-compose.yml`, pasar nuevas variables SMTP/JWT/CORS al servicio `backend` y actualizar default de `MOCK_OPENAPI_SPEC` a `sprints/04-auth-y-gobernanza/openapi.yaml`.
    - Actualizar `backend/.env.example` con todas las variables listadas en `spec.md` §2.2.
    - Aplicar cambios de `spec.md` §3.1 en `backend/prisma/schema.prisma` y generar la migración SQL editada respetando estrictamente `expand → backfill → constrain → contract` (incluyendo `ALTER TYPE "RolUsuario" RENAME VALUE 'ADMIN' TO 'CONTRALOR_GENERAL'` y el índice único parcial `invitacion_correo_pendiente_uniq`).
- **Criterios de aceptación (Listo cuando):**
  - `docker compose build` compila limpio en `node:24-alpine` sin advertencias del AWS SDK.
  - `npx prisma migrate deploy` corre limpio tanto sobre BD vacía como sobre una BD poblada con datos del Sprint 3 sin pérdida de información.
  - Mailpit responde en `http://localhost:8025` y `docker compose --profile mock up -d api_mock` responde `200` en `http://localhost:4010/api/v1/auth/me` con header `Authorization: Bearer mock`.

#### `SETUP-02` — Núcleo Compartido Backend: Enums, Filtros, `ScopeSeguridadPrisma`, Correo y Bitácora (`US_08`–`US_13`)
- **Responsable:** BE-1 *(revisa BE-2)* | **Depende de:** `SETUP-01` | **Rama:** `chore/setup-02-nucleo-seguridad-sprint-04`
- **Objetivo:** Congelar todas las interfaces, enums, puertos y utilidades transversales de Backend para eliminar bloqueos y conflictos entre `BE-1` y `BE-2` (Merge Gate 1).
- **Archivos bajo propiedad:** `src/domain/codigos/codigo-violado.enum.ts`, `src/domain/roles/*`, `src/core/filters/dominio-exception.filter.ts`, `src/core/interfaces/sesion-usuario.interface.ts`, `src/core/decorators/allow-without-center.decorator.ts`, `src/core/decorators/usuario-actual.decorador.ts`, `src/core/interfaces/mail/*`, `src/core/mail/*`, `src/core/interfaces/bitacora/*`, `src/core/bitacora/*`, `src/prisma/scope-seguridad.prisma.ts`, `src/prisma/prisma.module.ts`.
- **Checklist técnico:**
  - Normalizar los 4 valores legados de `CodigoDeViolacion` a `UPPER_SNAKE_CASE` y añadir los 11 códigos nuevos de `spec.md` §6.3.
  - Actualizar `DominioExceptionFilter` para mapear correctamente `401` (`CREDENCIALES_INVALIDAS`, `CUENTA_INACTIVA`, `SESION_REVOCADA`, `TOKEN_INVALIDO_O_EXPIRADO`), `403` (`ROL_INVALIDO`, `ACCESO_DENEGADO`, `SIN_CENTRO_ASIGNADO`), `409` (`CONFLICTO_CONCURRENCIA`, `CONFIRMACION_SALVEDADES_REQUERIDA`, `CORREO_YA_REGISTRADO`, `USUARIO_EXISTENTE_INACTIVO`, `INVITACION_PENDIENTE_EXISTENTE`, `CENTRO_CON_CONTRALOR_ACTIVO`, `ENTIDAD_REPETIDA`) y `429` (`CUENTA_BLOQUEADA_TEMPORALMENTE`), preservando `violationCode` y `detalles`.
  - Actualizar `Roles` (`+CONTRALOR_GENERAL`), `Permisos` (`+GESTIONAR_PERSONAL_JURISDICCION`, `+GESTIONAR_CENTROS_UNIVERSITARIOS`, `+GESTIONAR_JEFATURAS`) y `PERMISOS_POR_DEFECTO`.
  - Definir `ContextoSeguridadUsuario`, actualizar `SesionUsuario` y `UsuarioActual`, y crear `@AllowWithoutCenter()`.
  - Implementar `ScopeSeguridadPrisma` (con `whereCentroPermitido`, `wherePoaPermitido`, `whereActividadPermitida`, `wherePersonalDeJefa`) y exportarlo en `PrismaModule`.
  - Implementar `IMailPort` + `SmtpMailAdapter` (`nodemailer` leyendo `SMTP_*` / `MAIL_FROM`, con plantillas HTML limpias para invitación y recuperación) + `MailModule`, y `IBitacoraSeguridadPort` + `PrismaBitacoraSeguridadRepository` + `BitacoraModule` (soportando `tx?: TransactionHandle`).
- **Criterios de aceptación (Listo cuando):**
  - `npm --prefix backend run lint && npm --prefix backend run build && npm --prefix backend test` pasan en verde (actualizando únicamente referencias literales de los 4 códigos normalizados en specs existentes).

---

### Track BE-1 — Dominio Auth/Personal, Módulo Auth Real y Gestión de Personal

#### `BE-01` — Dominio Puro de Credenciales, Invitaciones y Personal + Pruebas Nivel 1 (`US_08`, `US_09`, `US_10`, `US_12`)
- **Responsable:** BE-1 | **Depende de:** `SETUP-02` | **Rama:** `feat/be-01-dominio-auth-personal`
- **Objetivo:** Encapsular en `src/domain/` (TypeScript puro, cero imports de NestJS/Prisma) todas las invariantes de credenciales, invitaciones y reglas de gestión de personal, cubiertas por pruebas unitarias Nivel 1.
- **Archivos bajo propiedad:** `src/domain/auth/politica-credenciales.util.ts`, `src/domain/auth/politica-credenciales.util.spec.ts`, `src/domain/personal/invitacion.entity.ts`, `src/domain/personal/invitacion.entity.spec.ts`, `src/domain/personal/gestion-personal.domain-service.ts`.
- **Checklist técnico:**
  - `politica-credenciales.util.ts`: `normalizarCorreo()`, `validarDominioPermitido(correo, dominiosEnv)`, `validarPoliticaPassword(password)` (>= 10 chars, mayúscula, minúscula, dígito), `calcularEstadoBloqueo(intentosFallidos, ahora)` (5 fallos → 15 min) y `generarTokenSeguro()` / `hashearTokenSha256()`.
  - `invitacion.entity.ts`: creación con validación de jerarquía (`JEFA` solo `CONTRALOR`/`AUDITOR`; `CONTRALOR_GENERAL` también `JEFA` con `centroId = null`), `reenviar(nuevoHash, nuevaExpiracion)` (solo si `PENDIENTE` no expirada), `revocar()`, `aceptar(usuarioCreadoId)` y verificación de vigencia.
  - `gestion-personal.domain-service.ts`: validaciones puras de traslado, intercambio `A ↔ B` (activos, centros distintos y no nulos, ambos en jurisdicción), inhabilitación (`motivo_baja.trim().length >= 10`, estado `ACTIVO`) y reactivación (estado `INACTIVO`).
  - Escribir suites Jest puras (`politica-credenciales.util.spec.ts` e `invitacion.entity.spec.ts`) cubriendo todos los caminos felices y excepciones.
- **Criterios de aceptación (Listo cuando):**
  - Cero imports externos en `src/domain/auth/` y `src/domain/personal/`.
  - `npm --prefix backend test -- domain/auth domain/personal` pasa al 100 % en < 2 s.

#### `BE-02` — Autenticación Real (`HttpOnly`), `JwtAuthGuard` en Vivo, CSRF/CORS y Tests de Guard (`US_08`, `US_09`, `US_10`)
- **Responsable:** BE-1 | **Depende de:** `BE-01` | **Rama:** `feat/be-02-auth-cookies-y-guard`
- **Objetivo:** Implementar de punta a punta todos los endpoints `/api/v1/auth/*`, reemplazar el guard mock por validación real contra BD y configurar cookies `HttpOnly`, CORS y `@nestjs/throttler`.
- **Archivos bajo propiedad:** `src/main.ts`, `src/app.module.ts`, `src/core/guards/jwt.guard.ts`, `src/core/guards/jwt.guard.spec.ts`, `src/core/auth/**`.
- **Checklist técnico:**
  - Configurar en `main.ts`: `app.use(cookieParser())`, `app.enableCors({ origin: corsOrigins, credentials: true })`, y en Swagger `.addCookieAuth('sb_access_token')` + `.addBearerAuth()`.
  - Configurar `ThrottlerModule` en `app.module.ts` y aplicar rate limiting estricto en endpoints públicos (`/login`, `/recuperar-password`, `/restablecer-password/*`, `/invitaciones/*`).
  - Reescribir `JwtAuthGuard`: eliminar por completo la estrategia `x-mock-*`; extraer JWT de cookie `sb_access_token` (fallback `Authorization: Bearer`); validar firma; consultar en BD `estado`, `token_version`, `rol`, `perfil_id` y `centro` vigente; validar `X-Requested-With: Silverback` en mutaciones cuando se autentica por cookie; rechazar `401 CUENTA_INACTIVA`, `401 SESION_REVOCADA` y `403 SIN_CENTRO_ASIGNADO` (salvo `@AllowWithoutCenter()`).
  - Implementar los 11 endpoints del Bloque A de `./openapi.yaml`:
    - `POST /auth/login` (`@HttpCode(200)`, sin tokens en body, cookies `sb_access_token` + `sb_refresh_token` con TTL `JWT_REFRESH_TTL_DAYS` o `JWT_REFRESH_REMEMBER_TTL_DAYS`, enfriamiento 5 fallos / 15 min, bitácora).
    - `GET /auth/me` (`@AllowWithoutCenter()`).
    - `POST /auth/refresh` (rotación atómica + detección de reuso que revoca toda la `familia_id` y registra `REFRESH_REUSO_DETECTADO`).
    - `POST /auth/logout` y `POST /auth/logout-all` (`@AllowWithoutCenter()`).
    - `POST /auth/cambiar-password` (`@AllowWithoutCenter()`, valida `password_actual`, `nueva !== actual`, revoca otras sesiones y emite cookies nuevas).
    - `POST /auth/recuperar-password` (`200` genérico anti-enumeración, invalida tokens previos, envía vía `IMailPort` solo si `ACTIVO`), `POST /auth/restablecer-password/validar` (`{ valido: true }` sin PII, `Cache-Control: no-store`) y `POST /auth/restablecer-password` (reinicia `intentos_fallidos`/`bloqueado_hasta`, `token_version++`, revoca sesiones).
    - `POST /auth/invitaciones/validar` (re-valida centro libre si `CONTRALOR`, `Cache-Control: no-store`) y `POST /auth/invitaciones/aceptar` (`201`, transacción `UnitOfWork`, crea `Usuario` + perfil + `HistorialAsignacionCentro`, marca `ACEPTADA`, auto-login emitiendo cookies `HttpOnly` y limpiando cualquier sesión previa).
  - Implementar `src/core/guards/jwt.guard.spec.ts` cubriendo los 5 escenarios de `spec.md` §8.1.
- **Criterios de aceptación (Listo cuando):**
  - Todos los endpoints `/auth/*` coinciden al 100 % con `./openapi.yaml` y regeneran `backend/openapi-spec.json` sin `type: "object"` en campos nullables.
  - `jwt.guard.spec.ts` pasa al 100 % y `x-mock-role` ya no otorga acceso en ningún entorno.

#### `BE-03` — Módulo de Gestión de Personal, Invitaciones, Rotación Bienal `A ↔ B` y Bajas (`US_09`, `US_10`, `US_12`)
- **Responsable:** BE-1 | **Depende de:** `BE-01`, `BE-02` | **Rama:** `feat/be-03-modulo-personal-rotacion`
- **Objetivo:** Implementar el nuevo bounded context `src/modules/personal/` respetando CQRS ligero, aislamiento Multi-Jefa sin `Contralor.jefa_id` y atomicidad transaccional.
- **Archivos bajo propiedad:** `src/modules/personal/**`, `src/app.module.ts` (registro de `PersonalModule`).
- **Checklist técnico:**
  - Crear `PersonalController` (`@Controller('personal')`, `@UseGuards(JwtAuthGuard, PermisosGuard)`, `@RequirePermissions(Permisos.GESTIONAR_PERSONAL_JURISDICCION)`), `PersonalService`, repositorios de escritura y consulta (`PrismaPersonalRepository`, `PrismaPersonalQueryRepository`), mappers y DTOs Swagger.
  - Implementar los 10 endpoints del Bloque B de `./openapi.yaml`:
    - `GET /personal/resumen`: usa `ScopeSeguridadPrisma` para listar centros, titulares, auditores, usuarios sin centro e inhabilitados de la jurisdicción actual + KPIs + `permite_intercambio`.
    - `GET /personal/invitaciones`, `POST /personal/invitaciones` (con `detalles` completos en `409 USUARIO_EXISTENTE_INACTIVO` y `409 CENTRO_CON_CONTRALOR_ACTIVO`), `POST /personal/invitaciones/:invitacionId/reenviar` y `POST /personal/invitaciones/:invitacionId/revocar`.
    - `PATCH /personal/usuarios/:usuarioId/centro`: traslado/asignación/desasignación en `UnitOfWork`, cierra/abre `HistorialAsignacionCentro`, `token_version++`, desvincula `Auditor` de `ActividadAuditor` en POAs `BORRADOR`/`DEVUELTA` conservándolo en `EN_REVISION`/`AUTORIZADO`, registra `USUARIO_TRASLADADO`.
    - `POST /personal/contralores/intercambiar`: intercambio atómico en 3 pasos (`A → null`, `B → centroA`, `A → centroB`) sin colisión `P2002`, cierra/abre ambos historiales, `token_version++` en ambos y registra `CONTRALORES_INTERCAMBIADOS`.
    - `POST /personal/usuarios/:usuarioId/inhabilitar`: `estado = INACTIVO`, `motivo_baja` >= 10 chars, `centro_id = null`, cierra historial, `token_version++`, revoca todas las `SesionUsuario`, desvincula auditor de POAs editables y registra `USUARIO_INHABILITADO`.
    - `POST /personal/usuarios/:usuarioId/reactivar`: valida centro libre (si aplica), cambia a `ACTIVO`, limpia `bloqueado_hasta`/`intentos_fallidos`, abre historial si se asigna centro y registra `USUARIO_REACTIVADO`.
    - `POST /personal/usuarios/:usuarioId/enviar-recuperacion`: genera `TokenRecuperacion` con `solicitado_por_usuario_id` y envía correo vía `IMailPort`.
    - `GET /personal/usuarios/:usuarioId/historial-centros`: devuelve línea de tiempo ordenada descendente por `fecha_inicio` validando jurisdicción Multi-Jefa.
- **Criterios de aceptación (Listo cuando):**
  - Todos los endpoints `/personal/*` cumplen exactamente `./openapi.yaml`, validan `ParseUUIDPipe`, bloquean intentos cruzados entre `JEFA_1` y `JEFA_2` con `403 ACCESO_DENEGADO` y regeneran `backend/openapi-spec.json`.

---

### Track BE-2 — Gobernanza en Dominio/Módulos Existentes, Centros Global, GC, Seeds/Bootstrap y E2E + CI

#### `BE-05` — Refactor de Dominio (`Poa`, `Actividad`, `Subactividad`), Includes, Mappers y Nivel 1 (`US_11`)
- **Responsable:** BE-2 | **Depende de:** `SETUP-02` | **Rama:** `refactor/be-05-dominio-gobernanza-centros`
- **Objetivo:** Migrar las reglas de tenencia de las entidades de dominio desde `contralor_id` hacia `centroId`, corregir el bug de IDs de auditor y agregar trazabilidad `enviadoPorUsuarioId` con pruebas Nivel 1.
- **Archivos bajo propiedad:** `src/domain/poa/poa.entity.ts`, `src/domain/poa/poa-gobernanza.spec.ts`, `src/domain/actividad/actividad.entity.ts`, `src/domain/actividad/subactividad.entity.ts`, `src/domain/actividad/entrega-subactividad.entity.ts`, `src/domain/actividad/interfaces/contexto-ejecucion-subactividad.interface.ts`, `src/domain/actividad/subactividad-dictamen.spec.ts`, `src/modules/poas/infrastructure/mappers/*`, `src/modules/actividades/infrastructure/types/*`, `src/modules/actividades/infrastructure/mappers/actividad.mapper.ts`, `subactividad.mapper.ts`, `entrega-subactividad.mapper.ts`.
- **Checklist técnico:**
  - `PoaEntity`: permitir `contralorId: string | null`; inyectar `idUsuarioJefaCentro` y validar `CONTRALOR` comparando `centroIdSesion !== null && centroIdSesion === this.centroUniversitarioId` y `JEFA` comparando `idUsuarioJefaCentro === idUsuarioActual`.
  - `ActividadEntity` y `ActividadMapper`: hidratar `centroId`, `idUsuarioJefaCentro` y `auditoresUsuariosIds` (IDs de `Usuario`, manteniendo `auditoresIds` solo para persistencia de `ActividadAuditor`); corregir `puedeSerModificadaPor()` para validar por `centroId` (`CONTRALOR`), `idUsuarioJefaCentro` (`JEFA`) y `centroId` + `auditoresUsuariosIds.includes(idUsuarioActual)` (`AUDITOR`).
  - `SubactividadEntity`, `EntregaSubActividadEntity` y `SubActividadMapper`: reemplazar `idUsuarioContralor` por `centroId` en `ContextoEjecucionSubActividad`; validar acceso operativo por `centroId`; agregar `enviadoPorUsuarioId` en `EntregaSubActividadEntity` y asignarlo en `consolidarEntregaARevision()`.
  - Actualizar includes Prisma (`PoaSecurityInclude`, `ActividadFullInclude`, `SubActividadEjecucionInclude`) para navegar vía `centro: { include: { jefa: true } }`.
  - Crear `src/domain/poa/poa-gobernanza.spec.ts` y actualizar `subactividad-dictamen.spec.ts` validando rotación de centro, centro vacante dictaminable por Jefa, auditor por `usuario_id` y `enviadoPorUsuarioId`.
- **Criterios de aceptación (Listo cuando):**
  - Cero referencias a `contralor.jefa` en mappers/includes y todas las pruebas unitarias de dominio pasan en verde.

#### `BE-06` — Gobernanza en Módulos `Poas`, `Dashboard`, `Catalogo` y `Auditores` + Fixes (`US_11`)
- **Responsable:** BE-2 | **Depende de:** `BE-05` | **Rama:** `refactor/be-06-gobernanza-poas-dashboard-catalogos`
- **Objetivo:** Aplicar `ScopeSeguridadPrisma` en POAs, Dashboard, Catálogo y Auditores, habilitar auto-creación de POA `BORRADOR` y cerrar los fixes de permisos y rezagos.
- **Archivos bajo propiedad:** `src/modules/poas/infrastructure/http/poas.controller.ts`, `src/modules/poas/application/poas.service.ts`, `src/modules/poas/infrastructure/repositories/prisma-poa-query.repository.ts`, `prisma-poa-query.repository.spec.ts`, `src/modules/dashboard/**`, `src/modules/catalogo/**`, `src/modules/auditores/**`.
- **Checklist técnico:**
  - `PoasController`: agregar `@RequirePermissions(Permisos.GESTIONAR_TRABAJO_POA)` en `presentar` y `cancelar-envio`, y `ParseUUIDPipe` en `:poaid`.
  - `PoasService` + `PoaQueryRepository`:
    - `obtenerMiPoaActual` usa `centroId` de sesión y ejecuta `upsert` atómico sobre `@@unique([centro_id, anio_fiscal])` creando POA vacío en `BORRADOR` si no existe (sin romper lecturas si ya existe).
    - `obtenerSupervisionCentros` filtra por `whereCentroPermitido(ctx)` (`centro.jefa.usuario_id`) y lee `centro.contralor` (nullable).
    - `presentarPoa` cuenta rezagos históricos pasando `poa.getCentroUniversitarioId()`.
    - `agregarActividad` valida que todos los `auditores_ids` existan, tengan `usuario.estado === ACTIVO` y pertenezcan al mismo `centro_id` del POA (`403 ACCESO_DENEGADO` si pertenecen a otro centro).
  - `Dashboard`: Contralor filtra por `poa.centro_id === ctx.centroId` y obtiene clave/nombre del centro directo de la sesión/BD (corrige `"Sin centro"` cuando hay 0 subactividades); Jefa y Rezago filtran por `poa.centro.jefa.usuario_id`.
  - `Catalogo`: `obtenerCentros` aplica `ScopeSeguridadPrisma.whereCentroPermitido(ctx)`.
  - `Auditores`: `obtenerAuditores` filtra `centro_id === ctx.centroId` y `usuario.estado === ACTIVO`.
- **Criterios de aceptación (Listo cuando):**
  - `GET /poas/mi-poa-actual` crea POA vacío de forma idempotente en un centro nuevo, `GET /dashboard/contralor/kpis` muestra su centro real, `GET /catalogos/centros` y `GET /auditores` aíslan estrictamente por jurisdicción/centro.

#### `BE-07` — Gobernanza en `Actividades`/`Subactividades`, Endpoints `CONTRALOR_GENERAL` en `Centros` y `GarbageCollector` (`US_11`, `US_13`)
- **Responsable:** BE-2 | **Depende de:** `BE-05` | **Rama:** `feat/be-07-gobernanza-actividades-centros-gc`
- **Objetivo:** Completar la migración de gobernanza en Actividades/Subactividades/Centros, exponer la administración global de centros para `CONTRALOR_GENERAL` y extender el CronJob de limpieza.
- **Archivos bajo propiedad:** `src/modules/actividades/application/actividades.service.ts`, `subactividades.service.ts`, `subactividades-supervision.service.ts`, `src/modules/actividades/infrastructure/repositories/prisma-actividad-query.repository.ts`, `prisma-subactividad-query.repository.ts`, `prisma-subactividad-supervision-query.repository.ts`, `src/modules/actividades/infrastructure/mappers/*response.mapper.ts`, `src/modules/actividades/dto/response/*`, `src/modules/centros/**`, `src/modules/garbage-collector/**`.
- **Checklist técnico:**
  - Reemplazar `construirFiltroAcceso()` en `PrismaActividadQueryRepository` y `PrismaSubActividadQueryRepository` por `ScopeSeguridadPrisma.whereActividadPermitida(ctx)`.
  - Actualizar `contarRezagosHistoricos()` para filtrar por `poa.centro_id` en lugar de `poa.contralor_id`.
  - Validar pertenencia de `auditores_ids` al centro del POA y estado `ACTIVO` en `ActividadesService.patchFichaTecnica()`.
  - Leer titular vigente desde `poa.centro.contralor` (nullable) en `obtenerDirectorio`, `obtenerVistaSupervision` y `obtenerPoaDeCentro`; anotar `@ApiProperty({ type: String, nullable: true })` donde corresponda.
  - Exponer `enviado_por` (`{ id, nombre_completo } | null`) desde `EntregaSubActividad.enviado_por` en `GET .../vista-supervision` y `GET .../versiones/:versionId`.
  - En `CentrosModule`: migrar `GET :centroId/poa` a `centro.jefa.usuario_id` + `poa.contralor` nullable, e implementar los 4 endpoints del Bloque C de `./openapi.yaml` protegidos con `@RequirePermissions(Permisos.GESTIONAR_CENTROS_UNIVERSITARIOS)` (`GET /centros`, `POST /centros`, `PATCH /centros/:centroId`, `PATCH /centros/:centroId/jefa` con registro en `BitacoraSeguridad`).
  - En `GarbageCollectorService`: agregar tarea programada para purgar `SesionUsuario` expiradas/revocadas con > 30 días, `TokenRecuperacion` expirados y marcar `InvitacionUsuario` vencidas como `EXPIRADA`.
- **Criterios de aceptación (Listo cuando):**
  - Cero referencias restantes a `contralor.jefa` o `poa.contralor.usuario_id` en todo `backend/src/`.
  - `CONTRALOR_GENERAL` administra centros/jefaturas con `200`/`201`, mientras `JEFA`/`CONTRALOR` reciben `403 ROL_INVALIDO`.

#### `BE-04` — Actualización de `seed.ts`, `bootstrap.ts` de Producción y Colección Postman (`US_08`–`US_13`)
- **Responsable:** BE-2 *(revisa BE-1)* | **Depende de:** `Merge Gate 3` | **Rama:** `chore/be-04-seed-bootstrap-postman`
- **Objetivo:** Proveer datos reproducibles de desarrollo alineados al nuevo modelo de gobernanza, un bootstrap limpio para VM piloto y una colección Postman/Thunder Client con cookies reales.
- **Archivos bajo propiedad:** `backend/prisma/seed.ts`, `backend/prisma/bootstrap.ts`, `docs/sprints/04-auth-y-gobernanza/postman/*`.
- **Checklist técnico:**
  - Actualizar `backend/prisma/seed.ts` al nuevo esquema (`CentroUniversitario.jefa_id`, `Auditor.centro_id`, `Poa` por `[centro_id, anio_fiscal]`, `EntregaSubActividad.enviado_por_usuario_id`, `HistorialAsignacionCentro`, contraseñas hasheadas con `bcrypt`) sembrando:
    - `CONTRALOR_GENERAL`, `JEFA_1` (CUCEI, CUVALLES, CUCEA vacante con 1 auditor) y `JEFA_2` (CUCS, CUCSH, CUTONALA).
    - 1 Contralor activo sin centro (`centro_id = null`), 1 Contralor `INACTIVO` con entregas históricas preservadas, 2 invitaciones `PENDIENTE` (1 Contralor + 1 Auditor) y los 4 escenarios de subactividades del Sprint 3 intactos.
  - Crear `backend/prisma/bootstrap.ts` 100 % idempotente (`upsert`): lee `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` y `BOOTSTRAP_ADMIN_NAME` para garantizar el `CONTRALOR_GENERAL` inicial, e incluye bloques comentados/preparados (con `upsert` por clave/título) para sembrar Centros reales de la UdeG y el Banco inicial de Actividades/Subactividades sin insertar datos ficticios.
  - Crear colección Postman en `docs/sprints/04-auth-y-gobernanza/postman/` con flujos de login (cookies automáticas + `X-Requested-With: Silverback`), rotación `A ↔ B`, invitaciones y verificación Multi-Jefa.
- **Criterios de aceptación (Listo cuando):**
  - `npx prisma migrate reset` siembra limpio e idempotente; `npm --prefix backend run prisma:bootstrap` ejecutado 2 veces seguidas no duplica registros.

#### `BE-08` — Suite E2E Nivel 2 (`supertest` + PostgreSQL) y Quality Gates en CI (`US_08`–`US_13`)
- **Responsable:** BE-2 | **Depende de:** `Merge Gate 3` | **Rama:** `test/be-08-e2e-seguridad-y-ci`
- **Objetivo:** Implementar la suite automatizada Nivel 2 contra PostgreSQL real y activar el pipeline de CI bloqueante con `lint`, `test`, `test:e2e` y `build`.
- **Archivos bajo propiedad:** `backend/test/**`, `.github/workflows/ci.yml`.
- **Checklist técnico:**
  - Crear helpers en `backend/test/helpers/`: bootstrap de app NestJS idéntica a `main.ts` (ValidationPipe, filters, `cookieParser`), `InMemoryMailSpy` sobrescribiendo `MAIL_PORT_TOKEN` y `limpiarBaseDeDatos()` con `TRUNCATE ... RESTART IDENTITY CASCADE`.
  - Implementar las 4 suites obligatorias definidas en `spec.md` §8.2 usando `supertest.agent()` con cookies reales y header `X-Requested-With: Silverback`:
    1. `test/auth-session.e2e-spec.ts`
    2. `test/invitaciones.e2e-spec.ts`
    3. `test/gobernanza-rotacion.e2e-spec.ts`
    4. `test/centros-contralor-general.e2e-spec.ts`
  - Actualizar `.github/workflows/ci.yml` en Node 24 agregando `services: postgres:15-alpine`, `npm run lint` (backend + frontend), `npm test` (Nivel 1), `prisma migrate deploy && npm run test:e2e -- --runInBand` (Nivel 2) y `npm run build` (backend + frontend).
- **Criterios de aceptación (Listo cuando):**
  - Todas las suites Nivel 1 y Nivel 2 pasan al 100 % en local y en GitHub Actions sin flakiness.

---

### Track FE-BFF — Contratos OpenAPI, Auth/Cookies, Middleware, Stores y Ensamblaje de Páginas

#### `FE-BFF-01` — Tipos OpenAPI, Unificación de Roles, Refactor de `api.ts` y Single-Flight Refresh (`US_08`–`US_12`)
- **Responsable:** FE-BFF | **Depende de:** `SETUP-01` | **Rama:** `feat/fe-bff-01-contrato-api-y-refresh`
- **Objetivo:** Publicar los contratos de props para desbloquear a `FE-UI` (Merge Gate 2) y migrar el cliente Axios al modelo seguro de cookies `HttpOnly`.
- **Archivos bajo propiedad:** `frontend/next.config.ts`, `src/types/roles.ts`, `src/types/generated/auth-gobernanza.d.ts`, `src/types/auth-api.ts`, `src/types/auth-contratos.ts`, `src/types/personal-api.ts`, `src/types/personal-contratos.ts`, `src/services/api.ts`.
- **Checklist técnico:**
  - Corregir `frontend/next.config.ts` a `export default nextConfig` leyendo `ALLOWED_DEV_ORIGINS` desde variable de entorno.
  - Generar `src/types/generated/auth-gobernanza.d.ts` con `npx openapi-typescript ../docs/sprints/04-auth-y-gobernanza/openapi.yaml -o src/types/generated/auth-gobernanza.d.ts`.
  - Crear alias tipados (`auth-api.ts`, `personal-api.ts`) e interfaces limpias `camelCase` (`auth-contratos.ts`, `personal-contratos.ts`) para todos los componentes de `FE-UI` (incluyendo los 8 modales de `06` y dropdown/modales de `07`).
  - Limpiar `src/types/roles.ts` eliminando `ADMIN` y dejando `CONTRALOR_GENERAL | JEFA | CONTRALOR | AUDITOR`.
  - Refactorizar `src/services/api.ts`:
    - Eliminar `MOCK_SESSION`, `obtenerRolActivo`, `obtenerUsuarioIdActivo`, `x-mock-role`, `x-mock-user-id` y cualquier lectura/escritura de `jwt_token` en `localStorage`.
    - Activar `withCredentials: true` e inyectar `X-Requested-With: Silverback` en todas las mutaciones (`POST`, `PUT`, `PATCH`, `DELETE`).
    - Implementar cola *single-flight* (`refreshEnCurso`) en el interceptor de respuesta: ante `401` (excluyendo `/auth/login`, `/auth/refresh` y endpoints públicos de token), disparar un único `POST /auth/refresh`; si falla, invocar callback de sesión expirada (`/login?reason=session_expired`).
    - Soportar `NEXT_PUBLIC_USE_MOCK_API=true` (solo en `development`) añadiendo `Authorization: Bearer prism-mock-token` + `Prefer` opcional para Prism `:4010`.
    - Verificar que `extraerErrorApi()` preserve `statusCode` (`400`/`401`/`403`/`409`/`429`), `violationCode` y `detalles`.
- **Criterios de aceptación (Listo cuando):**
  - `npm --prefix frontend run lint && npm --prefix frontend run build` compilan sin errores y las interfaces de props están listas en `develop` para `FE-UI`.

#### `FE-BFF-02` — Capa Auth, `middleware.ts`, `RoleShell`/`RoleMenu` y Páginas de Acceso y `/sin-centro` (`US_08`, `US_09`, `US_10`, `US_12`)
- **Responsable:** FE-BFF | **Depende de:** `FE-BFF-01` | **Rama:** `feat/fe-bff-02-auth-store-middleware-paginas`
- **Objetivo:** Implementar el flujo completo de sesión real, protección de rutas server/client y páginas públicas + `/sin-centro`.
- **Archivos bajo propiedad:** `src/middleware.ts`, `src/services/auth.service.ts`, `src/store/auth.store.ts`, `src/store/layout.store.ts`, `src/modules/perfiles/role-menu.tsx`, `src/modules/perfiles/role-shell.tsx`, `src/app/page.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/recuperar-password/page.tsx`, `src/app/(auth)/restablecer-password/page.tsx`, `src/app/(auth)/invitacion/page.tsx`, `src/app/sin-centro/page.tsx`.
- **Checklist técnico:**
  - Reescribir `auth.service.ts` con los 11 métodos contra `/api/v1/auth/*` (sin `USUARIOS_MOCK_POR_DEFECTO` ni `localStorage`).
  - Crear `auth.store.ts` (Zustand 5, solo estado serializable + acciones: `hidratarSesion`, `iniciarSesion`, `cerrarSesion`, `cerrarTodasLasSesiones`, `cambiarPassword`, `resetearEstadoGlobal`) y sincronizar `layout.store.ts` automáticamente desde `auth.store` (eliminando `MOCK_SESSION`).
  - Implementar `src/middleware.ts`: proteger rutas privadas verificando cookie `sb_access_token` o `sb_refresh_token` (redirigir a `/login` si faltan; redirigir a `/` si entra autenticado a `/login`; omitir check de cookie solo cuando `NEXT_PUBLIC_USE_MOCK_API=true` en dev).
  - Actualizar `role-menu.tsx` (retirar `ADMIN`, añadir `usuarios` → `/jefa/usuarios` visible únicamente para `JEFA`) y `role-shell.tsx` (esperar hidratación de `auth.store`, redirigir `CONTRALOR`/`AUDITOR` con `centro === null` a `/sin-centro?reason=no_center`, conectar callbacks de `HeaderPoa`, `ModalCambiarPassword` y `ModalConfirmarLogoutGlobal`).
  - Ensamblar las 4 páginas `(auth)/*` y `/sin-centro/page.tsx`. En `/restablecer-password` y `/invitacion`, leer `?token=` a estado de React al montar y limpiar inmediatamente la URL con `window.history.replaceState` antes de llamar a `/validar`.
- **Criterios de aceptación (Listo cuando):**
  - El ciclo completo (login, refresh, logout, recuperación, invitación con auto-login, `/sin-centro` con *Verificar asignación* y guardia por rol) funciona contra Prism y luego contra NestJS.

#### `FE-BFF-03` — Store, Servicio, Adapter, Hook Conector y Página `/jefa/usuarios` (`US_09`, `US_10`, `US_12`)
- **Responsable:** FE-BFF | **Depende de:** `FE-BFF-01` | **Rama:** `feat/fe-bff-03-gestion-personal-bff`
- **Objetivo:** Orquestar toda la lógica de datos y estado de la pantalla `/jefa/usuarios` siguiendo estrictamente el patrón React 19 + Zustand 5 (`useMemo` en hook conector, cero *computed getters* en store).
- **Archivos bajo propiedad:** `src/services/personal.service.ts`, `src/services/personal.adapter.ts`, `src/store/personal.store.ts`, `src/hooks/use-gestion-personal.ts`, `src/app/(dashboard)/jefa/usuarios/page.tsx`.
- **Checklist técnico:**
  - Implementar `personal.service.ts` para los 10 endpoints `/api/v1/personal/*`.
  - Implementar `personal.adapter.ts` formateando todas las fechas con `src/lib/date-formatter.ts` (`DD/MM/AAAA` en `America/Mexico_City`).
  - Implementar `personal.store.ts` gestionando estado crudo, cargas por acción, manejo explícito de `409 USUARIO_EXISTENTE_INACTIVO` (precargando `ModalReactivarUsuario` desde `error.detalles`), `409 CENTRO_CON_CONTRALOR_ACTIVO`, `409 INVITACION_PENDIENTE_EXISTENTE`, `400 DOMINIO_CORREO_NO_PERMITIDO`, carga *lazy* de `historialCentros` y recarga automática de resumen/invitaciones tras cada mutación exitosa.
  - Crear `use-gestion-personal.ts` usando selectores atómicos y `useMemo` para búsqueda en vivo y proyección de props hacia `FE-UI`, y ensamblar `src/app/(dashboard)/jefa/usuarios/page.tsx`.
- **Criterios de aceptación (Listo cuando):**
  - Todas las acciones y casos de error (`400`/`403`/`409`) de `/jefa/usuarios` responden correctamente contra Prism y luego contra NestJS.

#### `FE-BFF-04` — Retrocompatibilidad de Adapters/Stores Existentes y Limpieza en Logout (`US_11`, `US_08`)
- **Responsable:** FE-BFF | **Depende de:** `FE-BFF-02` | **Rama:** `fix/fe-bff-04-retrocompatibilidad-centros-vacantes`
- **Objetivo:** Blindar todos los módulos existentes del Frontend frente a centros vacantes (`contralor: null`), mostrar `enviado_por` y evitar fugas de estado en memoria al cambiar de usuario en el mismo navegador.
- **Archivos bajo propiedad:** `src/types/poa-api.ts`, `src/types/subactividades-api.ts`, `src/types/subactividades-contratos.ts`, `src/types/subactividades-supervision-api.ts`, `src/types/subactividades-supervision-contratos.ts`, `src/types/actividades-api.ts`, `src/services/poa-supervision.adapter.ts`, `src/services/subactividades-supervision.adapter.ts`, `src/services/subactividades.adapter.ts`, `src/services/actividades.adapter.ts`, y método `reset()` en los stores existentes invocado al hacer `logout`.
- **Checklist técnico:**
  - Tipar como `nullable` `poa.contralor`, `contralor_nombre` y `asignacion.contralor`, normalizando a `"Sin asignar"` en adapters cuando venga `null`.
  - Mapear `enviado_por` (`enviadoPor?: { id: string; nombreCompleto: string } | null`) en `subactividades-supervision.adapter.ts` y `subactividades.adapter.ts`.
  - Conectar en `auth.store.ts` la limpieza de stores operativos (`poa`, `poa-supervision`, `dashboard`, `actividades`, `subactividades-entrega`, `subactividades-supervision`, `personal`) al cerrar sesión o detectar `401`, evitando ver datos cacheados de un usuario anterior.
- **Criterios de aceptación (Listo cuando):**
  - Un centro vacante se visualiza limpio en `/jefa/poa`, `/jefa/actividades` y `/jefa/actividades/[id]` sin errores de runtime, y cambiar de cuenta `JEFA_1 → JEFA_2` en el mismo navegador no deja residuos en pantalla.

---

### Track FE-UI — Componentes Presentacionales Puros (Fieles a Mocks `01`–`07`)

> **Regla obligatoria para todo el Track FE-UI:** Ningún componente en `src/components/**` importa Axios, `services/` ni stores de auth/personal; reciben exclusivamente props y callbacks definidos en `src/types/*-contratos.ts`.

#### `FE-UI-01` — Layout Auth Compartido, Primitivos de Contraseña, Login y Recuperación (`US_08`, `US_09`)
- **Responsable:** FE-UI | **Depende de:** `FE-BFF-01` (Merge Gate 2) | **Rama:** `feat/fe-ui-01-auth-base-login-recuperacion`
- **Objetivo:** Construir los primitivos compartidos de autenticación y las pantallas `01-login.html` y `02-recuperacion-contrasena.html`.
- **Archivos bajo propiedad:** `src/components/auth/AuthSplitLayout.tsx`, `PasswordInputToggle.tsx`, `ChecklistPoliticaPassword.tsx`, `FormularioLogin.tsx`, `FormularioRecuperarPassword.tsx`.
- **Checklist técnico:**
  - `AuthSplitLayout.tsx`: panel izquierdo institucional SIMA (`#15274D` con `/logo.png` + fallback SVG, cabecera móvil `< lg`) parametrizable con badge, título, descripción y contenido contextual.
  - `PasswordInputToggle.tsx`: input accesible con toggle ojo abierto/cerrado (`aria-pressed`).
  - `ChecklistPoliticaPassword.tsx`: validación visual en vivo (>= 10 chars, mayúscula, minúscula, número, coincidencia y regla opcional *"Distinta a la actual"*).
  - `FormularioLogin.tsx` (fiel a `mocks/01-login.html`): banners `reset`, `sesion`, `401 credenciales`, `401 inactiva`, `429 bloqueo`, checkbox `recordarDispositivo`, spinner loading y aviso de registro privado sin botón de alta.
  - `FormularioRecuperarPassword.tsx` (fiel a `mocks/02-recuperacion-contrasena.html`): formulario con estados loading/`400`/`429`/red y vista de confirmación genérica anti-enumeración.
- **Criterios de aceptación (Listo cuando):**
  - Componentes 100 % presentacionales, accesibles (`role="alert"`, `role="status"`) y fieles a los mocks `01` y `02` en móvil y escritorio.

#### `FE-UI-02` — Vistas de Restablecimiento, Activación por Invitación y Usuario Sin Centro (`US_09`, `US_10`, `US_12`)
- **Responsable:** FE-UI | **Depende de:** `FE-UI-01` | **Rama:** `feat/fe-ui-02-restablecer-invitacion-sin-centro`
- **Objetivo:** Implementar las pantallas fieles a `03-restablecer-contrasena.html`, `04-activar-cuenta.html` y `05-usuario-sin-centro.html` reutilizando `AuthSplitLayout`, `PasswordInputToggle` y `ChecklistPoliticaPassword`.
- **Archivos bajo propiedad:** `src/components/auth/FormularioRestablecerPassword.tsx`, `VistaActivarCuenta.tsx`, `VistaSinCentro.tsx`.
- **Checklist técnico:**
  - `FormularioRestablecerPassword.tsx` (mock `03`): estados `validando`, `valido`, `guardando`, `error`, `expirado` (`401`) y `exito` (`200`).
  - `VistaActivarCuenta.tsx` (mock `04`): estados `validando`, `valida` (soportando `CONTRALOR` con centro, `CONTRALOR`/`AUDITOR` sin centro con aviso ámbar, y `JEFA` ocultando plantel), `activando`, `409 ocupado` y `401 inválida/revocada`.
  - `VistaSinCentro.tsx` (mock `05`): cabecera simplificada, parametrización `Contralor`/`Auditor`, banner `403 redirigido`, botón *"Verificar asignación"* con loading y aviso *"Sin cambios por ahora"*, botones *"Cambiar contraseña"* y *"Cerrar sesión"*.
- **Criterios de aceptación (Listo cuando):**
  - Todos los estados definidos en `mocks/03`, `04` y `05` se renderizan fielmente sin acoplarse a Axios ni stores.

#### `FE-UI-03` — Menú de Perfil en `HeaderPoa`, Modales de Seguridad y Ajustes en Histórico/Plantel (`US_08`, `US_11`)
- **Responsable:** FE-UI | **Depende de:** `FE-UI-01` | **Rama:** `feat/fe-ui-03-header-perfil-y-historico`
- **Objetivo:** Evolucionar `HeaderPoa.tsx` con el menú desplegable de sesión (mock `07`), crear los modales compartidos de contraseña/logout global y reflejar `contralor: null` / `enviadoPor` en las vistas existentes.
- **Archivos bajo propiedad:** `src/components/ui/HeaderPoa.tsx`, `src/components/auth/ModalCambiarPassword.tsx`, `src/components/auth/ModalConfirmarLogoutGlobal.tsx`, `src/components/subactividades/supervision/InformacionPlantel.tsx`, `src/components/subactividades/supervision/VistaHistoricaSupervision.tsx`, `src/components/subactividades/contralor/VistaHistorial.tsx`.
- **Checklist técnico:**
  - `HeaderPoa.tsx` (fiel a `mocks/07-perfil-y-cambiar-password.html`): dropdown accesible (`aria-haspopup`, cierre clic fuera y `ESC`), variantes con/sin badge de centro y callbacks tipados (`onAbrirCambiarPassword`, `onAbrirLogoutGlobal`, `onCerrarSesion`).
  - `ModalCambiarPassword.tsx` (reutilizado en `HeaderPoa` y `/sin-centro`): 3 campos con `PasswordInputToggle`, `ChecklistPoliticaPassword` con regla *"Distinta a la actual"*, banners `401` y `400`, estado loading.
  - `ModalConfirmarLogoutGlobal.tsx`: modal de confirmación ámbar antes de revocar todos los dispositivos.
  - `InformacionPlantel.tsx`, `VistaHistoricaSupervision.tsx` y `VistaHistorial.tsx`: mostrar badge suave `"Sin contralor asignado"` cuando el titular vigente sea `null` y mostrar `"Remitido por: {enviadoPor.nombreCompleto}"` en versiones históricas cuando exista.
- **Criterios de aceptación (Listo cuando):**
  - `HeaderPoa` opera por props/callbacks (o fallback limpio sin romper renders), los modales cumplen `mock 07` y las vistas históricas muestran `enviadoPor`.

#### `FE-UI-04` — Pantalla `/jefa/usuarios` (Estructura, Pestañas, Tarjetas y Estados Vacíos) (`US_10`, `US_12`)
- **Responsable:** FE-UI | **Depende de:** `FE-BFF-01` (Merge Gate 2) | **Rama:** `feat/fe-ui-04-personal-vista-principal`
- **Objetivo:** Construir la vista principal de Gestión de Usuarios y Centros fiel a `06-gestion-usuarios-centros.html`.
- **Archivos bajo propiedad:** `src/components/personal/ContenedorGestionPersonal.tsx`, `TarjetaCentroPersonal.tsx`, `TablaInvitacionesPendientes.tsx`, `PanelOtrosUsuarios.tsx`, `EstadoVacioPersonal.tsx`.
- **Checklist técnico:**
  - Barra de herramientas con buscador, botón *"Intercambio Bienal (A ↔ B)"* (deshabilitado con tooltip cuando `!permiteIntercambio`) y botón *"Invitar Usuario"*, más toast de feedback.
  - 3 pestañas con contadores dinámicos (*Centros y Titulares*, *Invitaciones Pendientes*, *Sin Centro e Inhabilitados*).
  - `TarjetaCentroPersonal.tsx`: variante **Con Titular** (fecha `Desde: DD/MM/AAAA`, conteo auditores, *Enviar recuperación*, *Ver historial*, *Intercambiar*, *Gestionar Plantel*) y variante **Vacante** (borde punteado, conteo de auditores adscritos, *Gestionar Plantel*, *Asignar existente*, *+ Invitar nuevo*).
  - `TablaInvitacionesPendientes.tsx` (solo *Reenviar* y *Revocar*) y `PanelOtrosUsuarios.tsx` (tarjetas de activos sin centro e inhabilitados con fecha/motivo de baja).
  - `EstadoVacioPersonal.tsx`: mensajes específicos por pestaña vacía y búsqueda sin coincidencias.
- **Criterios de aceptación (Listo cuando):**
  - Todas las pestañas, variantes vacante/ocupado y estados vacíos coinciden con `mocks/06-gestion-usuarios-centros.html`.

#### `FE-UI-05` — Suite de 8 Modales Interactivos de Gestión de Personal (`US_09`, `US_10`, `US_12`)
- **Responsable:** FE-UI | **Depende de:** `FE-BFF-01` (Merge Gate 2) | **Rama:** `feat/fe-ui-05-personal-modales`
- **Objetivo:** Construir los 8 modales presentacionales de `06-gestion-usuarios-centros.html` con soporte de cierre por `ESC`/backdrop y visualización de errores de negocio.
- **Archivos bajo propiedad:** `src/components/personal/modales/ModalInvitarUsuario.tsx`, `ModalAsignarCentro.tsx`, `ModalGestionarPlantel.tsx`, `ModalIntercambioContralores.tsx`, `ModalInhabilitarUsuario.tsx`, `ModalReactivarUsuario.tsx`, `ModalHistorialAdscripciones.tsx`, `ModalConfirmacionAccion.tsx`, `index.ts`.
- **Checklist técnico:**
  - `ModalInvitarUsuario.tsx`: bloqueo dinámico de centros ocupados si rol = `CONTRALOR`, avisos para `409 USUARIO_EXISTENTE_INACTIVO` (con botón directo *"Ir a Reactivar Cuenta"*), `409 INVITACION_PENDIENTE_EXISTENTE` y `400 DOMINIO_CORREO_NO_PERMITIDO`.
  - `ModalAsignarCentro.tsx`: modo bidireccional (`centro-fijo` y `usuario-fijo`) con aviso contextual de impacto inmediato.
  - `ModalGestionarPlantel.tsx`: soporta plantel ocupado y vacante, mostrando siempre la lista y acciones de Auditores adscritos.
  - `ModalIntercambioContralores.tsx`: pre-selección opcional de Contralor A, validación anti-mismo contralor y aviso de que los auditores permanecen en su plantel.
  - `ModalInhabilitarUsuario.tsx`: contador en vivo `0 / 10 mín.` para `motivo_baja` y lista de efectos inmediatos.
  - `ModalReactivarUsuario.tsx`: muestra fecha/motivo de baja previa y selector de centro disponible o *"Sin centro asignado"*.
  - `ModalHistorialAdscripciones.tsx`: timeline cronológico (loading/vacío/listado con fechas `DD/MM/AAAA`) y `ModalConfirmacionAccion.tsx` (variantes *Recuperación*, *Revocar invitación* y *Dejar sin centro*).
- **Criterios de aceptación (Listo cuando):**
  - Los 8 modales son 100 % presentacionales, accesibles (`role="dialog"`, `aria-modal="true"`, `ESC`) y fieles a `mocks/06-gestion-usuarios-centros.html`.

---

## 5. Plantilla de Prompt SDD para Agentes de IA y Checklist de PR

```text
Lee en este orden:
1. `AGENTS.md`
2. `docs/architecture/01-dominio-y-lenguaje-ubicuo.md`, `02-arquitectura-del-sistema.md` (o `05-arquitectura-frontend.md` si es Frontend) y `03-estandares-y-flujo-sdd.md`
3. Toda la carpeta `docs/sprints/04-auth-y-gobernanza/` (`spec.md`, `openapi.yaml`, `backlog.md` y los `mocks/` relevantes)

Implementa exclusivamente la tarjeta `<ID-TARJETA>` (ej. BE-03) de `backlog.md`:
- Respeta estrictamente el Mapa de Propiedad de Archivos: no modifiques archivos de otros tracks.
- Cumple literalmente el Glosario de Identificadores Exactos (`spec.md` §2), el contrato `openapi.yaml` y las reglas de `spec.md`.
- Prohibido usar `any`, dejar lógica de negocio en controladores/componentes UI o guardar tokens en `localStorage`.
- Al finalizar, ejecuta los checks del workspace afectado (`lint`, `build`, `test` / `test:e2e`) y reporta archivos modificados y resultados.
```

### Checklist Obligatorio de Cierre de PR por Tarjeta
- [ ] Rama creada desde `develop` con prefijo semántico (`chore/`, `feat/`, `refactor/`, `fix/`, `test/`) y alcance limitado a la tarjeta.
- [ ] Cero errores de `lint` y compilación limpia (`build`) en el workspace modificado; cero usos nuevos de `any`.
- [ ] Identificadores, códigos de violación (`UPPER_SNAKE_CASE`), nombres de cookies y DTOs coinciden al 100 % con `spec.md` y `openapi.yaml`.
- [ ] En Backend: `backend/openapi-spec.json` regenerado si hubo cambios en DTOs/controladores; pruebas Nivel 1 (y Nivel 2 en `BE-08`) en verde.
- [ ] En Frontend: cero imports de Axios/services en `src/components/**`; cero *computed getters* con objetos nuevos en Zustand; fechas en `DD/MM/AAAA` (`America/Mexico_City`).

---

## 6. Definition of Done (DoD) Global del Sprint 04

1. **Seguridad y Sesión Real End-to-End:** Login, refresh rotativo con detección de reuso, logout individual/global, cambio de contraseña, recuperación autoservicio/asistida y registro privado por invitación operan 100 % con cookies `HttpOnly` y `X-Requested-With: Silverback`; `x-mock-*` y `MOCK_SESSION` eliminados del código productivo.
2. **Gobernanza por Centro Universitario verificada:** Trasladar o intercambiar (`A ↔ B`) Contralores entre centros de una Jefa surte efecto **inmediato** (`403` en centro anterior, `200` en centro nuevo), los Auditores permanecen en su plantel, un Contralor sin centro ve `/sin-centro` (`403 SIN_CENTRO_ASIGNADO` en módulos), las bajas lógicas revocan sesiones preservando historial/`enviado_por`, y un centro nuevo auto-crea su POA `BORRADOR`.
3. **Aislamiento Multi-Jefa sin `Contralor.jefa_id`:** `JEFA_1` y `JEFA_2` están completamente aisladas en Dashboard, POAs, Actividades, Catálogo de Centros y Gestión de Personal (incluyendo usuarios sin centro e inhabilitados).
4. **Preparación para Piloto en VM:** Los 4 `Dockerfile` corren sobre `node:24-alpine` sin advertencias del AWS SDK; `Mailpit` funciona en Docker local; `prisma/bootstrap.ts` es idempotente; y `CONTRALOR_GENERAL` puede crear centros y asignar Jefas vía API.
5. **Calidad y CI en Verde:** `.github/workflows/ci.yml` aprueba automáticamente `lint`, pruebas Nivel 1 (`test`), pruebas Nivel 2 (`test:e2e` contra PostgreSQL real) y `build` de ambos workspaces.