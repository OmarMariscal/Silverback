# Sprint 04 — Especificación Técnica y Funcional (`spec.md`)

**Proyecto:** Silverback (SIMA — Sistema Integral de Monitoreo de Auditorías)  
**Sprint:** `04-auth-y-gobernanza` — Autenticación Segura (`HttpOnly`), Registro por Invitación, Gobernanza por Centro Universitario, Rotación Bienal y Pruebas E2E  
**Historias de Usuario:** `US_08`, `US_09`, `US_10`, `US_11`, `US_12`, `US_13` *(continuación de `US_01`–`US_03` del Sprint 02 y `US_04`–`US_07` del Sprint 03)*  
**Contrato API asociado:** [`./openapi.yaml`](./openapi.yaml)  
**Backlog y Tarjetas Kanban:** [`./backlog.md`](./backlog.md)  
**Prototipos UI aprobados:** [`./mocks/`](./mocks/) (`01` a `07`)

---

## 1. Objetivo y Fronteras del Sprint

**Objetivo:** Habilitar autenticación institucional basada en cookies `HttpOnly` con rotación de Refresh Tokens, registro privado exclusivamente por invitación y recuperación segura de contraseña; reestructurar la gobernanza de datos para que los POAs, actividades, evidencias y personal pertenezcan al **Centro Universitario** y su **Jefatura** (soportando rotación bienal `A ↔ B` y bajas lógicas sin pérdida histórica); preparar el terreno backend para `CONTRALOR_GENERAL` y despliegue piloto en VM (`bootstrap.ts`, Node 24 y Mailpit); y consolidar pruebas automatizadas Nivel 1 (dominio/guards) y Nivel 2 (E2E con `supertest` + PostgreSQL).

### 1.1 Incluido en el Sprint (*In Scope*)
- **Autenticación y Ciclo de Vida de Sesión (`US_08`):**
  - Login con cookies `HttpOnly` (`sb_access_token` JWT de 15 min + `sb_refresh_token` opaco rotativo con TTL configurable en `.env`: 7 días por defecto / 30 días con `recordar_dispositivo = true`).
  - Rotación obligatoria de Refresh Token con detección de reuso (revoca toda la `familia_id`).
  - Validación en vivo en `JwtAuthGuard` (consulta indexada en BD de `estado`, `token_version`, `rol`, `perfil_id` y `centro_id` vigente).
  - `GET /auth/me`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, `POST /auth/cambiar-password`.
  - Protección anti fuerza bruta en dos capas (`@nestjs/throttler` + enfriamiento de 15 min tras 5 fallos consecutivos), protección CSRF (`CORS_ALLOWED_ORIGINS` con `credentials: true` + header `X-Requested-With: Silverback`) y retiro definitivo de headers mock (`x-mock-*`) y tokens en `localStorage`.
- **Recuperación de Contraseña (`US_09`):**
  - Flujo autoservicio anti-enumeración (`POST /auth/recuperar-password`, `POST /auth/restablecer-password/validar`, `POST /auth/restablecer-password`) con enlaces temporales de un solo uso (30 min, hash SHA-256).
  - Respaldo administrativo asistido por Jefatura (`POST /personal/usuarios/:usuarioId/enviar-recuperacion`).
  - Puerto de correo desacoplado (`IMailPort` + `SmtpMailAdapter`) y servicio **Mailpit** en `docker-compose.yml` (`:1025` SMTP / `:8025` Web UI).
- **Registro Privado por Invitación (`US_10`):**
  - Sin botón de registro público en `/login`.
  - Emisión, listado, reenvío (rotación de token + reinicio de 72 h) y revocación desde Jefatura (`CONTRALOR`/`AUDITOR`) o `CONTRALOR_GENERAL` (`JEFA`/`CONTRALOR`/`AUDITOR`).
  - Validación y aceptación (`POST /auth/invitaciones/validar` y `POST /auth/invitaciones/aceptar`) con creación propia de contraseña y auto-login inmediato.
  - Restricción opcional de dominios institucionales mediante variable de entorno `ALLOWED_EMAIL_DOMAINS` (libre por defecto en piloto; lista para `@academicos.udg.mx`).
- **Reestructuración de Gobernanza por Centro Universitario (`US_11`):**
  - Migración SQL no destructiva (`expand → backfill → constrain → contract`) que mueve `jefa_id` de `Contralor` a `CentroUniversitario` (nullable), migra `Auditor.contralor_id` a `Auditor.centro_id`, hace `Contralor.centro_id` nullable con restricción `UNIQUE` (máximo 1 titular activo por plantel), cambia unicidad de `Poa` a `@@unique([centro_id, anio_fiscal])` y añade `EntregaSubActividad.enviado_por_usuario_id`.
  - Helper centralizado `ScopeSeguridadPrisma` aplicado en **todos** los módulos existentes (`poas`, `actividades`, `centros`, `dashboard`, `catalogo`, `auditores`).
  - Auto-creación idempotente (`upsert`) de POA vacío en `BORRADOR` en `GET /poas/mi-poa-actual` cuando el centro no tiene POA del año fiscal vigente.
  - Aislamiento estricto en `GET /catalogos/centros`, `GET /auditores` y validación de pertenencia de auditores al guardar actividades/fichas técnicas.
- **Gestión de Personal, Rotación Bienal y Bajas (`US_12`):**
  - Pantalla `/jefa/usuarios` (cuarto ítem del sidebar de Jefatura: `Dashboard → Actividades → POA → Usuarios`) con 3 pestañas (*Centros y Titulares*, *Invitaciones Pendientes*, *Sin Centro e Inhabilitados*) y 8 modales interactivos.
  - Asignación/traslado/desasignación (`PATCH /personal/usuarios/:usuarioId/centro`), intercambio atómico `A ↔ B` (`POST /personal/contralores/intercambiar`), baja lógica con `motivo_baja` >= 10 chars (`POST /personal/usuarios/:usuarioId/inhabilitar`), reactivación (`POST /personal/usuarios/:usuarioId/reactivar`) e historial inmutable de adscripciones (`GET /personal/usuarios/:usuarioId/historial-centros`).
  - Pantalla dedicada `/sin-centro` (fuera de `RoleShell`) para Contralores/Auditores activos temporalmente sin plantel asignado.
  - Menú desplegable de perfil en `HeaderPoa.tsx` + `ModalCambiarPassword` + `ModalConfirmarLogoutGlobal`.
- **Base de `CONTRALOR_GENERAL`, Bitácora, Infraestructura y Fixes de Deuda (`US_13`):**
  - Unificación de rol `ADMIN` → `CONTRALOR_GENERAL` en PostgreSQL, Backend y Frontend.
  - Endpoints backend protegidos para `CONTRALOR_GENERAL`: `GET /centros`, `POST /centros`, `PATCH /centros/:centroId`, `PATCH /centros/:centroId/jefa`.
  - Tabla `BitacoraSeguridad` (escritura transaccional en backend en todos los eventos de seguridad y gobernanza).
  - Script idempotente `backend/prisma/bootstrap.ts` para producción/piloto (crea `CONTRALOR_GENERAL` inicial desde `.env` y deja estructura lista para sembrar Centros y Banco inicial).
  - Actualización de los 4 `Dockerfile` (`backend` y `frontend`, dev y prod) a **`node:24-alpine`** + `@types/node` en `frontend/package.json`.
  - Fixes de deuda técnica detectados en auditoría:
    1. Normalización de los 4 valores legados de `CodigoDeViolacion` con espacio a `UPPER_SNAKE_CASE` (`ESTADO_INVALIDO`, `ROL_INVALIDO`, `DATOS_INSUFICIENTES`, `FECHA_INVALIDA`).
    2. Adición de `@RequirePermissions(Permisos.GESTIONAR_TRABAJO_POA)` y `ParseUUIDPipe` faltantes en `PoasController` (`presentar` y `cancelar-envio`).
    3. Corrección de bug en `ActividadEntity`/`ActividadMapper` donde `puedeSerModificadaPor()` comparaba `auditor_id` de perfil contra `usuario_id`.
    4. Corrección de `DashboardService.getKpisContralor` para leer clave/nombre de centro directo del perfil (evitando `"Sin centro"` con POA `BORRADOR` vacío).
    5. Corrección de `contarRezagosHistoricos()` para contar rezagos por `centro_id` en lugar de `contralor_id`.
    6. Higiene de `frontend/next.config.ts` (`export default nextConfig` + `ALLOWED_DEV_ORIGINS` por `.env`) y `@ApiProperty({ type: String, nullable: true })` en DTOs de Auth.
  - Pruebas automatizadas **Nivel 1** (dominio puro + `JwtAuthGuard`) y **Nivel 2** (suite E2E con `supertest` sobre PostgreSQL real) + *Quality Gates* bloqueantes en `.github/workflows/ci.yml`.

### 1.2 Fuera de Alcance (*Out of Scope* — Diferido Explícitamente)

| Iniciativa diferida | Sprint destino | Justificación técnica |
| :--- | :--- | :--- |
| Flujo de Oficio de Inicio para Auditorías (`SIN_EMPEZAR → SOLICITADO → EN_PROGRESO`) y Modificatorio de POA | **Sprint 05 — Oficios y Modificatorio** | Prioridad inmediata del piloto operativo con Jefas y Contralores. |
| Pantallas visuales Frontend para el módulo `CONTRALOR_GENERAL` | **Post-piloto** | El piloto inicial opera con Jefas y Contralores; los endpoints backend y `bootstrap.ts` ya quedan listos en Sprint 04. |
| Visor visual en Frontend de `BitacoraSeguridad` y panel de sesiones abiertas por dispositivo | **Iteración futura** | La tabla y escritura transaccional quedan activas desde Sprint 04 para auditoría de mantenimiento. |
| Invitación de Auditores ejecutada directamente por el rol `CONTRALOR` y pantallas operativas del rol `AUDITOR` | **Iteración dedicada de Auditores** | En Sprint 04 la Jefatura centraliza RRHH de Contralores y Auditores. |
| Carga definitiva del catálogo real del Banco de Actividades/Subactividades | **Pendiente de insumos de Contralores** | `bootstrap.ts` deja el bloque idempotente preparado para inyectar las plantillas en cuanto se recopilen. |

---

## 2. Glosario de Identificadores Exactos (Fuente Única Anti-Desviaciones SDD)

Todo código Backend, Frontend, SQL, OpenAPI y prueba automatizada debe usar **literalmente** estos identificadores:

### 2.1 Cookies, Headers y Rutas Frontend
- **Access Cookie:** `sb_access_token` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` cuando `NODE_ENV=production`).
- **Refresh Cookie:** `sb_refresh_token` (`HttpOnly`, `SameSite=Lax`, `Path=/api/v1/auth`, `Secure` cuando `NODE_ENV=production`).
- **Header anti-CSRF obligatorio en mutaciones desde navegador (`POST`/`PUT`/`PATCH`/`DELETE`):** `X-Requested-With: Silverback`.
- **Rutas públicas Frontend:** `/login`, `/recuperar-password`, `/restablecer-password`, `/invitacion`.
- **Ruta especial (autenticado sin centro):** `/sin-centro`.
- **Ruta nueva Jefatura:** `/jefa/usuarios`.
- **Query params de contexto Frontend:** `/login?reset=success`, `/login?reason=session_expired`, `/sin-centro?reason=no_center`.

### 2.2 Variables de Entorno Nuevas (`backend/.env.example`)
| Variable | Valor por defecto (dev) | Uso |
| :--- | :--- | :--- |
| `JWT_ACCESS_SECRET` | `dev-change-me-access-secret-min-32-chars` | Firma HMAC-SHA256 de `sb_access_token`. |
| `JWT_ACCESS_TTL` | `15m` | Tiempo de vida del Access Token. |
| `JWT_REFRESH_TTL_DAYS` | `7` | Días de vigencia de `sb_refresh_token` (sesión normal). |
| `JWT_REFRESH_REMEMBER_TTL_DAYS` | `30` | Días de vigencia cuando `recordar_dispositivo = true`. |
| `INVITATION_TTL_HOURS` | `72` | Vigencia de enlaces de invitación. |
| `PASSWORD_RESET_TTL_MINUTES` | `30` | Vigencia de enlaces de recuperación de contraseña. |
| `ALLOWED_EMAIL_DOMAINS` | `""` *(vacío = sin restricción)* | Lista separada por comas de dominios permitidos (ej. `academicos.udg.mx`). |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3001` | Lista separada por comas de orígenes permitidos con `credentials: true`. |
| `FRONTEND_URL` | `http://localhost:3001` | Base URL para construir enlaces en correos (`/invitacion`, `/restablecer-password`). |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `mailpit` / `1025` / `false` | Servidor SMTP (Mailpit en Docker local). |
| `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | `""` / `""` / `no-reply@silverback.udg.mx` | Credenciales y remitente SMTP. |
| `BOOTSTRAP_ADMIN_EMAIL` / `PASSWORD` / `NAME` | *(requeridas al ejecutar bootstrap)* | Credenciales iniciales del `CONTRALOR_GENERAL` en `prisma/bootstrap.ts`. |

### 2.3 Enums Exactos
- **`RolUsuario` / `Roles`:** `CONTRALOR_GENERAL`, `JEFA`, `CONTRALOR`, `AUDITOR` *(se elimina `ADMIN`)*.
- **`EstadoUsuario`:** `ACTIVO`, `INACTIVO`.
- **`EstadoInvitacion`:** `PENDIENTE`, `ACEPTADA`, `REVOCADA`, `EXPIRADA`.
- **`Permisos` (nuevos):** `GESTIONAR_PERSONAL_JURISDICCION`, `GESTIONAR_CENTROS_UNIVERSITARIOS`, `GESTIONAR_JEFATURAS`.
- **`TipoEventoSeguridad`:** `LOGIN_EXITOSO`, `LOGIN_FALLIDO`, `CUENTA_BLOQUEADA`, `LOGOUT`, `LOGOUT_GLOBAL`, `REFRESH_REUSO_DETECTADO`, `PASSWORD_CAMBIADO`, `RECUPERACION_SOLICITADA`, `RECUPERACION_COMPLETADA`, `INVITACION_ENVIADA`, `INVITACION_REENVIADA`, `INVITACION_REVOCADA`, `INVITACION_ACEPTADA`, `USUARIO_TRASLADADO`, `CONTRALORES_INTERCAMBIADOS`, `USUARIO_INHABILITADO`, `USUARIO_REACTIVADO`, `CENTRO_CREADO`, `CENTRO_JEFA_ASIGNADA`.

---

## 3. Modelo de Datos (`backend/prisma/schema.prisma`) y Estrategia de Migración

### 3.1 Esquema Prisma Objetivo (Bloques 1, 3, 4 y 5)

```prisma
enum RolUsuario {
  CONTRALOR_GENERAL
  JEFA
  CONTRALOR
  AUDITOR
}

enum EstadoUsuario {
  ACTIVO
  INACTIVO
}

enum EstadoInvitacion {
  PENDIENTE
  ACEPTADA
  REVOCADA
  EXPIRADA
}

enum TipoEventoSeguridad {
  LOGIN_EXITOSO
  LOGIN_FALLIDO
  CUENTA_BLOQUEADA
  LOGOUT
  LOGOUT_GLOBAL
  REFRESH_REUSO_DETECTADO
  PASSWORD_CAMBIADO
  RECUPERACION_SOLICITADA
  RECUPERACION_COMPLETADA
  INVITACION_ENVIADA
  INVITACION_REENVIADA
  INVITACION_REVOCADA
  INVITACION_ACEPTADA
  USUARIO_TRASLADADO
  CONTRALORES_INTERCAMBIADOS
  USUARIO_INHABILITADO
  USUARIO_REACTIVADO
  CENTRO_CREADO
  CENTRO_JEFA_ASIGNADA
}

model CentroUniversitario {
  id                     String                      @id @default(uuid())
  nombre                 String                      @unique
  clave                  String                      @unique
  activo                 Boolean                     @default(true)

  jefa_id                String?
  jefa                   Jefa?                       @relation(fields: [jefa_id], references: [id])

  contralor              Contralor?
  auditores              Auditor[]
  poas                   Poa[]
  invitaciones           InvitacionUsuario[]
  historial_asignaciones HistorialAsignacionCentro[]
  eventos_bitacora       BitacoraSeguridad[]

  @@index([jefa_id])
}

model Usuario {
  id                    String                      @id @default(uuid())
  nombre_completo       String
  correo                String                      @unique
  password_encriptada   String
  rol                   RolUsuario

  estado                EstadoUsuario               @default(ACTIVO)
  token_version         Int                         @default(0)
  intentos_fallidos     Int                         @default(0)
  bloqueado_hasta       DateTime?                   @db.Timestamptz()
  ultimo_acceso         DateTime?                   @db.Timestamptz()
  fecha_creacion        DateTime                    @default(now()) @db.Timestamptz()
  fecha_baja            DateTime?                   @db.Timestamptz()
  motivo_baja           String?                     @db.Text
  dado_de_baja_por_id   String?
  dado_de_baja_por      Usuario?                    @relation("BajasUsuario", fields: [dado_de_baja_por_id], references: [id])
  bajas_emitidas        Usuario[]                   @relation("BajasUsuario")

  jefa                  Jefa?
  contralor             Contralor?
  auditor               Auditor?

  entregas_enviadas     EntregaSubActividad[]       @relation("EntregasEnviadas")
  entregas_dictaminadas EntregaSubActividad[]       @relation("EntregasDictaminadas")

  sesiones              SesionUsuario[]
  tokens_recuperacion   TokenRecuperacion[]         @relation("TokensRecuperacionUsuario")
  recuperaciones_env    TokenRecuperacion[]         @relation("TokensRecuperacionSolicitante")
  invitaciones_emitidas InvitacionUsuario[]         @relation("InvitacionesEmitidas")
  invitacion_origen     InvitacionUsuario?          @relation("InvitacionUsuarioCreado")
  historial_centros     HistorialAsignacionCentro[] @relation("HistorialUsuario")
  asignaciones_hechas   HistorialAsignacionCentro[] @relation("AsignacionesRealizadas")
  eventos_actor         BitacoraSeguridad[]         @relation("BitacoraActor")
  eventos_objetivo      BitacoraSeguridad[]         @relation("BitacoraObjetivo")

  @@index([rol, estado])
}

model Jefa {
  id         String                @id @default(uuid())
  usuario_id String                @unique
  usuario    Usuario               @relation(fields: [usuario_id], references: [id])
  centros    CentroUniversitario[]
}

model Contralor {
  id         String               @id @default(uuid())
  usuario_id String               @unique
  usuario    Usuario              @relation(fields: [usuario_id], references: [id])
  centro_id  String?              @unique
  centro     CentroUniversitario? @relation(fields: [centro_id], references: [id])
  poas       Poa[]
}

model Auditor {
  id          String               @id @default(uuid())
  usuario_id  String               @unique
  usuario     Usuario              @relation(fields: [usuario_id], references: [id])
  centro_id   String?
  centro      CentroUniversitario? @relation(fields: [centro_id], references: [id])
  actividades ActividadAuditor[]

  @@index([centro_id])
}

model Poa {
  id                         String              @id @default(uuid())
  anio_fiscal                Int
  estado                     EstadoPoa           @default(BORRADOR)
  fecha_aprobado             DateTime?           @db.Timestamptz()
  fecha_devolucion           DateTime?           @db.Timestamptz()
  mensaje_resolucion         String?             @db.Text
  contralor_id               String?
  contralor                  Contralor?          @relation(fields: [contralor_id], references: [id])
  centro_id                  String
  centro                     CentroUniversitario @relation(fields: [centro_id], references: [id])
  actividades                Actividad[]
  ultima_secuencia_actividad Int                 @default(0)

  @@unique([centro_id, anio_fiscal])
  @@index([centro_id])
}

model EntregaSubActividad {
  id                         String         @id @default(uuid())
  sub_actividad_id           String
  version                    Int
  estado_dictamen            EstadoDictamen @default(EN_REVISION)
  comentarios_entrega        String?        @db.Text
  comentario_dictamen        String?        @db.Text
  autorizada_con_pendientes  Boolean        @default(false)
  enviado_por_usuario_id     String?
  dictaminado_por_usuario_id String?
  fecha_envio                DateTime       @default(now()) @db.Timestamptz()
  fecha_dictamen             DateTime?      @db.Timestamptz()

  sub_actividad              SubActividad   @relation(fields: [sub_actividad_id], references: [id], onDelete: Cascade)
  enviado_por                Usuario?       @relation("EntregasEnviadas", fields: [enviado_por_usuario_id], references: [id])
  dictaminado_por            Usuario?       @relation("EntregasDictaminadas", fields: [dictaminado_por_usuario_id], references: [id])
  evidencias                 Evidencia[]
  observaciones              Observacion[]

  @@unique([sub_actividad_id, version])
  @@index([sub_actividad_id])
  @@index([enviado_por_usuario_id])
  @@index([dictaminado_por_usuario_id])
}

model SesionUsuario {
  id                   String    @id @default(uuid())
  usuario_id           String
  familia_id           String
  token_hash           String    @unique
  recordar_dispositivo Boolean   @default(false)
  user_agent           String?
  ip_origen            String?
  expira_en            DateTime  @db.Timestamptz()
  revocado_en          DateTime? @db.Timestamptz()
  reemplazado_por_id   String?
  fecha_creacion       DateTime  @default(now()) @db.Timestamptz()

  usuario              Usuario   @relation(fields: [usuario_id], references: [id], onDelete: Cascade)

  @@index([usuario_id, revocado_en])
  @@index([familia_id])
  @@index([expira_en])
}

model InvitacionUsuario {
  id                      String               @id @default(uuid())
  correo                  String
  nombre_completo         String
  rol                     RolUsuario
  centro_id               String?
  estado                  EstadoInvitacion     @default(PENDIENTE)
  token_hash              String               @unique
  expira_en               DateTime             @db.Timestamptz()
  invitado_por_usuario_id String
  usuario_creado_id       String?              @unique
  fecha_creacion          DateTime             @default(now()) @db.Timestamptz()
  fecha_aceptacion        DateTime?            @db.Timestamptz()
  fecha_revocacion        DateTime?            @db.Timestamptz()

  centro                  CentroUniversitario? @relation(fields: [centro_id], references: [id])
  invitado_por            Usuario              @relation("InvitacionesEmitidas", fields: [invitado_por_usuario_id], references: [id])
  usuario_creado          Usuario?             @relation("InvitacionUsuarioCreado", fields: [usuario_creado_id], references: [id])

  @@index([correo, estado])
  @@index([centro_id, estado])
  @@index([expira_en])
}

model TokenRecuperacion {
  id                        String    @id @default(uuid())
  usuario_id                String
  token_hash                String    @unique
  expira_en                 DateTime  @db.Timestamptz()
  usado_en                  DateTime? @db.Timestamptz()
  solicitado_por_usuario_id String?
  fecha_creacion            DateTime  @default(now()) @db.Timestamptz()

  usuario                   Usuario   @relation("TokensRecuperacionUsuario", fields: [usuario_id], references: [id], onDelete: Cascade)
  solicitado_por            Usuario?  @relation("TokensRecuperacionSolicitante", fields: [solicitado_por_usuario_id], references: [id])

  @@index([usuario_id, usado_en])
  @@index([expira_en])
}

model HistorialAsignacionCentro {
  id                      String              @id @default(uuid())
  usuario_id              String
  centro_id               String
  rol                     RolUsuario
  fecha_inicio            DateTime            @default(now()) @db.Timestamptz()
  fecha_fin               DateTime?           @db.Timestamptz()
  motivo                  String?             @db.Text
  asignado_por_usuario_id String?

  usuario                 Usuario             @relation("HistorialUsuario", fields: [usuario_id], references: [id])
  centro                  CentroUniversitario @relation(fields: [centro_id], references: [id])
  asignado_por            Usuario?            @relation("AsignacionesRealizadas", fields: [asignado_por_usuario_id], references: [id])

  @@index([usuario_id, fecha_fin])
  @@index([centro_id, fecha_fin])
}

model BitacoraSeguridad {
  id                  String               @id @default(uuid())
  evento              TipoEventoSeguridad
  actor_usuario_id    String?
  objetivo_usuario_id String?
  centro_id           String?
  ip_origen           String?
  user_agent          String?
  detalles            Json?
  fecha_evento        DateTime             @default(now()) @db.Timestamptz()

  actor               Usuario?             @relation("BitacoraActor", fields: [actor_usuario_id], references: [id])
  objetivo            Usuario?             @relation("BitacoraObjetivo", fields: [objetivo_usuario_id], references: [id])
  centro              CentroUniversitario? @relation(fields: [centro_id], references: [id])

  @@index([evento, fecha_evento])
  @@index([actor_usuario_id])
  @@index([objetivo_usuario_id])
}
```

### 3.2 Orden Estricto de Migración SQL (`expand → backfill → constrain → contract`)
Generar con `npx prisma migrate dev --create-only --name sprint_04_auth_y_gobernanza` y editar el SQL para ejecutar exactamente en este orden:
1. `ALTER TYPE "RolUsuario" RENAME VALUE 'ADMIN' TO 'CONTRALOR_GENERAL';`
2. Crear nuevos enums (`EstadoUsuario`, `EstadoInvitacion`, `TipoEventoSeguridad`), nuevas tablas (`SesionUsuario`, `InvitacionUsuario`, `TokenRecuperacion`, `HistorialAsignacionCentro`, `BitacoraSeguridad`) y nuevas columnas nullable / con `@default` en `CentroUniversitario`, `Usuario`, `Auditor` y `EntregaSubActividad`.
3. **Backfill determinista:**
   - `CentroUniversitario.jefa_id` ← `Contralor.jefa_id` del contralor asociado al centro.
   - `Auditor.centro_id` ← `Contralor.centro_id` vía `Auditor.contralor_id`.
   - `EntregaSubActividad.enviado_por_usuario_id` ← `SubActividad → Actividad → Poa → Contralor → usuario_id`.
   - `Usuario.correo = LOWER(TRIM(correo))`.
   - Insertar registros abiertos (`fecha_fin = NULL`, `motivo = 'Asignación inicial migrada'`) en `HistorialAsignacionCentro` para cada `Contralor` y `Auditor` existente.
4. **Restringir y contraer:**
   - Volver nullable `Contralor.centro_id` y `Poa.contralor_id`.
   - Reemplazar índice `UNIQUE(contralor_id, anio_fiscal)` en `Poa` por `UNIQUE(centro_id, anio_fiscal)`.
   - Crear `UNIQUE(centro_id)` en `Contralor` (PostgreSQL permite múltiples `NULL` y garantiza máximo 1 titular activo por centro).
   - Crear índice único parcial: `CREATE UNIQUE INDEX "invitacion_correo_pendiente_uniq" ON "InvitacionUsuario" ("correo") WHERE "estado" = 'PENDIENTE';`
   - Eliminar columnas legadas `Contralor.jefa_id` y `Auditor.contralor_id`.

---

## 4. Contrato de Núcleo (Bloqueante Fase 0) y Convivencia con Stoplight Prism

### 4.1 Contrato de Núcleo Congelado en `SETUP-02`
Antes de habilitar trabajo paralelo en los 2 tracks de Backend, `SETUP-02` congela:
1. **`SesionUsuario` / `ContextoSeguridadUsuario` (`src/core/interfaces/sesion-usuario.interface.ts`):**
   ```ts
   export interface ContextoSeguridadUsuario {
     usuarioId: string;
     rol: Roles;
     centroId: string | null;
     perfilId: string | null;
   }

   export interface SesionUsuario {
     usuario_id: string;
     correo: string;
     nombre_completo: string;
     rol: Roles;
     centro_id: string | null;
     centro_clave: string | null;
     centro_nombre: string | null;
     perfil_id: string | null;
     token_version: number;
     sesion_id: string | null;
     actor: Actor;
   }
   ```
2. **Decorador `@AllowWithoutCenter()` (`src/core/decorators/allow-without-center.decorator.ts`):** Aplicado en `/auth/*` (`me`, `refresh`, `logout`, `logout-all`, `cambiar-password`). Si un `CONTRALOR` o `AUDITOR` tiene `centro_id === null` y el endpoint no lleva este decorador, `JwtAuthGuard` rechaza inmediatamente con `403 SIN_CENTRO_ASIGNADO`.
3. **Helper `ScopeSeguridadPrisma` (`src/prisma/scope-seguridad.prisma.ts`):** Centraliza `whereCentroPermitido(ctx)`, `wherePoaPermitido(ctx)`, `whereActividadPermitida(ctx)` y `wherePersonalDeJefa(jefaId)` para todos los repositorios de lectura.
4. **Puerto `IMailPort` (`src/core/interfaces/mail/mail-port.interface.ts`):** Expone `enviarInvitacion(...)` y `enviarRecuperacionPassword(...)`, implementado en prod/dev por `SmtpMailAdapter` y sustituible en pruebas E2E por `InMemoryMailSpy`.

### 4.2 Convivencia entre Auth Real y Stoplight Prism (`:4010`)
- `GET /api/v1/auth/me` es la **única fuente de verdad** de sesión en el Frontend (`auth.store.ts`).
- `frontend/src/middleware.ts` verifica presencia de cookie `sb_access_token` o `sb_refresh_token` en rutas privadas y redirige a `/login` en servidor.
- **Modo Contract-First (`NEXT_PUBLIC_USE_MOCK_API=true` únicamente en `.env.local` de desarrollo contra Prism `:4010`):**
  - `middleware.ts` omite la verificación de cookie en servidor para delegar la hidratación al cliente contra Prism.
  - `api.ts` adjunta `Authorization: Bearer prism-mock-token` (únicamente cuando `NODE_ENV === 'development' && NEXT_PUBLIC_USE_MOCK_API === 'true'`) para satisfacer el `securityScheme` `bearerAuth` de Prism, más `Prefer: example=...` opcional para alternar perfiles (`jefa_activa`, `contralor_cucei`, `contralor_sin_centro`).
  - Al cambiar a NestJS real (`NEXT_PUBLIC_USE_MOCK_API=false`), el navegador opera **100 % con cookies `HttpOnly`** y `withCredentials: true`, sin ningún token en JavaScript ni `localStorage`.

---

## 5. Mapa de Impacto (*Blast Radius*) sobre Módulos Existentes

| Módulo / Capa | Archivos exactos a refactorizar | Reemplazo obligatorio | Retrocompatibilidad |
| :--- | :--- | :--- | :--- |
| **Core / Auth / Exceptions** | `codigo-violado.enum.ts`, `dominio-exception.filter.ts`, `jwt.guard.ts`, `roles.enum.ts`, `permisos.enum.ts`, `permisos-por-rol.map.ts`, `main.ts` | Normalizar 4 códigos a `UPPER_SNAKE_CASE`; mapear `401`, `403`, `409`, `429`; retirar `x-mock-*`; leer cookie `sb_access_token` (fallback `Bearer`); validar BD en vivo + CSRF `X-Requested-With`; CORS con `credentials: true` + `cookie-parser`. | Eliminar referencias en FE a strings con espacio si existieran; agregar `401`/`429` en `extraerErrorApi()`. |
| **Dominio POA / Actividad / Subactividad** | `poa.entity.ts`, `actividad.entity.ts`, `subactividad.entity.ts`, `entrega-subactividad.entity.ts`, `contexto-ejecucion-subactividad.interface.ts` | Autorizar `CONTRALOR` por `centroIdSesion === entidad.centroId`; `JEFA` por `idUsuarioJefaCentro`; `AUDITOR` por `centroId` + `auditoresUsuariosIds.includes(usuarioId)`; persistir `enviadoPorUsuarioId` en `EntregaSubActividadEntity`. | Actualizar tests de dominio (`subactividad-dictamen.spec.ts`) al nuevo contexto basado en `centroId`. |
| **Includes y Mappers** | `poa-security-include.ts`, `poa.mapper.ts`, `actividad-full-include.ts`, `actividad.mapper.ts`, `subactividad-ejecucion-include.ts`, `subactividad.mapper.ts`, `entrega-subactividad.mapper.ts` | Cambiar `contralor: { include: { jefa: true } }` por `centro: { include: { jefa: true } }`; hidratar `centroId` y `auditoresUsuariosIds`. | Transparente hacia contratos HTTP. |
| **Módulo POAs** | `prisma-poa-query.repository.ts`, `poas.service.ts`, `poas.controller.ts` | `obtenerMiPoaActual` usa `upsert [centro_id, anio_fiscal]` (`BORRADOR`); `obtenerSupervisionCentros` filtra por `centro.jefa.usuario_id` y lee `centro.contralor`; `presentarPoa` cuenta rezagos por `centro_id`; `agregarActividad` valida auditores del mismo centro activos; agregar `@RequirePermissions(GESTIONAR_TRABAJO_POA)` y `ParseUUIDPipe`. | Aditivo; elimina `404` al entrar por primera vez a POA de centro nuevo. |
| **Módulo Actividades / Subactividades** | `prisma-actividad-query.repository.ts`, `prisma-subactividad-query.repository.ts`, `prisma-subactividad-supervision-query.repository.ts`, `subactividades.service.ts`, `actividades.service.ts` | Reemplazar `construirFiltroAcceso()` por `ScopeSeguridadPrisma`; `contarRezagosHistoricos` por `centro_id`; leer titular desde `poa.centro.contralor` (nullable); exponer `enviado_por` en `vista-supervision` y `versiones/:id`; validar auditores en `patchFichaTecnica`. | `contralor` / `contralor_nombre` pasan a `nullable: true` (FE muestra `"Sin asignar"`). `enviado_por` es aditivo. |
| **Módulo Centros** | `prisma-centros-query.repository.ts`, `centros.service.ts`, `centros.controller.ts` | Filtrar `GET :centroId/poa` por `centro.jefa.usuario_id` y `poa.contralor` nullable; añadir endpoints de `CONTRALOR_GENERAL` (`GET/POST /centros`, `PATCH /centros/:id`, `PATCH /centros/:id/jefa`). | `poa.contralor` nullable en `GET :centroId/poa`. |
| **Módulo Dashboard** | `prisma-dashboard-query.repository.ts`, `dashboard.service.ts`, `dashboard.controller.ts` | Contralor filtra por `poa.centro_id === sesion.centro_id` y obtiene clave/nombre del centro directo de sesión/BD; Jefa y Rezago filtran por `poa.centro.jefa.usuario_id`. | Corrige `"Sin centro"` cuando el POA `BORRADOR` está vacío. |
| **Catálogo, Auditores y GC** | `prisma-catalogo-query.repository.ts`, `prisma-auditores-query.repository.ts`, `garbage-collector.service.ts` | `obtenerCentros` usa `whereCentroPermitido(ctx)`; `obtenerAuditores` filtra `centro_id === sesion.centro_id` + `estado === ACTIVO`; GC limpia sesiones expiradas/revocadas > 30d, tokens vencidos y marca invitaciones vencidas como `EXPIRADA`. | Contratos JSON intactos; datos correctamente aislados. |

---

## 6. Máquinas de Estado, Invariantes, Permisos y Matriz de Errores

### 6.1 Invariantes Obligatorias
1. **Normalización y dominios:** Todo correo se normaliza (`trim().toLowerCase()`). Si `ALLOWED_EMAIL_DOMAINS` no está vacío, rechaza dominios fuera de lista (`400 DOMINIO_CORREO_NO_PERMITIDO`).
2. **Política de contraseñas:** Mínimo **10 caracteres**, **1 mayúscula**, **1 minúscula**, **1 dígito** (`400 PASSWORD_DEBIL`), hash `bcrypt` (cost `12`). En `cambiar-password`, `nueva_password !== password_actual`.
3. **Anti-enumeración y bloqueo:** `POST /auth/login` no revela si falló correo o contraseña; 5 fallos consecutivos fijan `bloqueado_hasta = now + 15 min` (`429 CUENTA_BLOQUEADA_TEMPORALMENTE`). `POST /auth/recuperar-password` responde siempre `200 OK` genérico (no envía correo a cuentas inexistentes o `INACTIVO`).
4. **Rotación de Refresh Token:** Cada `POST /auth/refresh` invalida el token previo (`reemplazado_por_id`) y emite uno nuevo en la misma `familia_id`. Reutilizar un token ya reemplazado revoca toda la `familia_id`, registra `REFRESH_REUSO_DETECTADO` y devuelve `401 SESION_REVOCADA`.
5. **Tokens secretos fuera de URL:** Validación y consumo de invitaciones/recuperación usan `POST` con `{ token }` en JSON y `Cache-Control: no-store`. En BD solo se persiste SHA-256 (`token_hash`). Frontend limpia `?token=` con `window.history.replaceState` y declara `Referrer-Policy: no-referrer`.
6. **Jerarquía y conflictos de invitación:** `JEFA` invita solo `CONTRALOR`/`AUDITOR` en centros de su jurisdicción (o `centro_id: null`); `CONTRALOR_GENERAL` puede invitar también `JEFA` (`centro_id: null`). Conflictos devuelven `409` (`CORREO_YA_REGISTRADO`, `USUARIO_EXISTENTE_INACTIVO` con `detalles` para reactivar, `INVITACION_PENDIENTE_EXISTENTE`, `CENTRO_CON_CONTRALOR_ACTIVO` re-validado también al aceptar).
7. **Visibilidad Multi-Jefa sin `Contralor.jefa_id`:** Una Jefa ve: (a) personal asignado a sus centros (`centro.jefa_id === jefa.id`), y (b) personal con `centro_id === null` (sin centro o inhabilitado) cuyo último `HistorialAsignacionCentro` pertenezca a uno de sus centros o cuya `InvitacionUsuario` haya sido emitida por ella.
8. **Rotación `A ↔ B` y efecto en trabajo en vuelo:** Intercambio atómico en 3 pasos (`A → null`, `B → centroA`, `A → centroB`) dentro de `UnitOfWork`, cerrando/abriendo `HistorialAsignacionCentro` e incrementando `token_version` de ambos. Los POAs, evidencias en borrador y auditores permanecen en el centro. Al trasladar o inhabilitar a un `AUDITOR`, se desvincula de `ActividadAuditor` en POAs `BORRADOR`/`DEVUELTA` y se conserva (sin acceso operativo) en POAs `EN_REVISION`/`AUTORIZADO`.
9. **Inhabilitación (`INACTIVO`):** Jamás ejecuta `DELETE` sobre `Usuario`; exige `motivo_baja` (>= 10 chars), pone `centro_id = null`, cierra historial abierto, incrementa `token_version++` y revoca todas sus `SesionUsuario`.

### 6.2 Matriz de Permisos (`Permisos` × `RolUsuario`)

| Permiso | `CONTRALOR_GENERAL` | `JEFA` | `CONTRALOR` | `AUDITOR` |
| :--- | :---: | :---: | :---: | :---: |
| `LEER_POA` | ✅ | ✅ | ✅ | ✅ |
| `GESTIONAR_CONTENIDO_POA` / `GESTIONAR_TRABAJO_POA` / `GESTIONAR_TRABAJO_SUBACTIVIDADES` / `VER_DASHBOARD_CONTRALOR` | — | — | ✅ | — |
| `GESTIONAR_SUPERVISION_POA` / `GESTIONAR_SUPERVISION_SUBACTIVIDADES` / `VER_DASHBOARD_JEFATURA` | — | ✅ | — | — |
| `VER_DASHBOARD_AUDITOR` | — | — | — | ✅ |
| `GESTIONAR_PERSONAL_JURISDICCION` | ✅ | ✅ | — | — |
| `GESTIONAR_CENTROS_UNIVERSITARIOS` / `GESTIONAR_JEFATURAS` | ✅ | — | — | — |

### 6.3 Matriz de Códigos de Violación (`CodigoDeViolacion` → HTTP Status)

| `CodigoDeViolacion` | HTTP | Escenario de disparo |
| :--- | :---: | :--- |
| `CREDENCIALES_INVALIDAS` | `401` | Correo o contraseña incorrectos en login o contraseña actual incorrecta en cambio de clave. |
| `CUENTA_INACTIVA` | `401` | Usuario `INACTIVO` intenta autenticarse, refrescar o usar sesión. |
| `SESION_REVOCADA` | `401` | `token_version` desactualizado, sesión cerrada o reuso detectado de Refresh Token. |
| `TOKEN_INVALIDO_O_EXPIRADO` | `401` | JWT/Refresh inválido o expirado; token de invitación/recuperación inexistente, vencido, revocado o usado. |
| `ROL_INVALIDO` | `403` | Rol sin permiso para la operación solicitada. |
| `ACCESO_DENEGADO` | `403` | Recurso, plantel o usuario fuera de jurisdicción Multi-Jefa o Multi-Centro (IDOR). |
| `SIN_CENTRO_ASIGNADO` | `403` | Contralor o Auditor `ACTIVO` con `centro_id === null` intenta consumir un módulo operativo. |
| *(RecursoNoEncontradoException)* | `404` | UUID inexistente (`usuarioId`, `invitacionId`, `centroId`, etc.). |
| `ESTADO_INVALIDO` / `DATOS_INSUFICIENTES` / `FECHA_INVALIDA` | `400` | Acción sobre invitación no `PENDIENTE`, baja/reactivación redundante, `motivo_baja` < 10 chars, auditor de otro centro. |
| `PASSWORD_DEBIL` | `400` | Contraseña < 10 chars o sin mayúscula/minúscula/dígito, o igual a la actual. |
| `DOMINIO_CORREO_NO_PERMITIDO` | `400` | Correo fuera de `ALLOWED_EMAIL_DOMAINS`. |
| `CORREO_YA_REGISTRADO` | `409` | Invitación a correo de usuario `ACTIVO`. |
| `USUARIO_EXISTENTE_INACTIVO` | `409` | Invitación a correo de usuario `INACTIVO` (incluye `detalles: { usuario_id, nombre_completo, rol, fecha_baja, motivo_baja }`). |
| `INVITACION_PENDIENTE_EXISTENTE` | `409` | Ya existe una invitación `PENDIENTE` para ese correo. |
| `CENTRO_CON_CONTRALOR_ACTIVO` | `409` | Intento de invitar, asignar o reactivar `CONTRALOR` en plantel ocupado (incluye `detalles: { centro_id, centro_clave, contralor_actual_nombre }`). |
| `ENTIDAD_REPETIDA` | `409` | Clave o nombre de Centro Universitario duplicado. |
| `CUENTA_BLOQUEADA_TEMPORALMENTE` | `429` | 5 fallos consecutivos de login (15 min; `detalles: { bloqueado_hasta, minutos_restantes }`) o rate limit excedido. |

---

## 7. Historias de Usuario y Criterios de Aceptación (Gherkin)

### `US_08` — Autenticación Segura, Sesiones Persistentes (`HttpOnly`) y Cambio de Contraseña
> **Como** usuario registrado y activo de SIMA, **quiero** iniciar sesión con cookies `HttpOnly`, mantener mi sesión con renovación transparente y poder cambiar mi contraseña o cerrar sesiones **para** operar de forma segura sin exponer credenciales.

```gherkin
Característica: Autenticación segura y ciclo de vida de sesión (US_08)
  Como usuario registrado de SIMA
  Quiero autenticarme mediante cookies HttpOnly y gestionar mi sesión y contraseña
  Para acceder únicamente a los módulos autorizados para mi rol

  Escenario: Inicio de sesión exitoso con opción "Mantener sesión iniciada"
    Dado que existe un usuario "CONTRALOR" activo asignado a "CUCEI"
    Cuando envía POST /api/v1/auth/login con correo (normalizable a minúsculas), contraseña válida y recordar_dispositivo = true
    Entonces el backend responde HTTP 200 con { usuario } sin exponer tokens en el JSON
    Y establece las cookies HttpOnly "sb_access_token" (15 min) y "sb_refresh_token" (30 días)
    Y registra "LOGIN_EXITOSO" en BitacoraSeguridad y actualiza ultimo_acceso
    Y el frontend redirige a "/contralor/dashboard"

  Escenario: Rotación de Refresh Token y detección de reuso (robo de token)
    Dado que una sesión activa tiene un Refresh Token T1 de la familia F1
    Cuando el cliente invoca POST /api/v1/auth/refresh con T1
    Entonces el backend emite cookies nuevas con T2 en la misma familia F1 y marca T1 como reemplazado
    Y si posteriormente se presenta T1 de nuevo en POST /api/v1/auth/refresh
    Entonces el backend revoca toda la familia F1, limpia las cookies, registra "REFRESH_REUSO_DETECTADO" y responde HTTP 401 (SESION_REVOCADA)

  Escenario: Bloqueo temporal por fuerza bruta y rechazo de cuentas inactivas
    Dado que un usuario "CONTRALOR" falla su contraseña 5 veces consecutivas
    Cuando intenta iniciar sesión nuevamente antes de 15 minutos
    Entonces el backend responde HTTP 429 (CUENTA_BLOQUEADA_TEMPORALMENTE) con bloqueado_hasta y registra "CUENTA_BLOQUEADA"
    Y si un usuario "INACTIVO" intenta iniciar sesión responde HTTP 401 (CUENTA_INACTIVA)

  Escenario: Cambio de contraseña autenticado revoca otras sesiones conservando la actual
    Dado que un usuario autenticado abre el modal "Cambiar contraseña" desde HeaderPoa o /sin-centro
    Cuando envía POST /api/v1/auth/cambiar-password con password_actual correcta y nueva_password válida y distinta
    Entonces el backend actualiza password_encriptada, incrementa token_version, revoca otras sesiones y emite cookies nuevas para la sesión actual
    Y registra "PASSWORD_CAMBIADO" en BitacoraSeguridad

  Escenario: Protección de rutas y cierre de sesión individual y global
    Dado que un visitante sin cookies válidas accede a "/jefa/dashboard"
    Cuando el middleware de Next.js o GET /api/v1/auth/me evalúa la solicitud
    Entonces redirige a "/login"
    Y al ejecutar POST /api/v1/auth/logout o POST /api/v1/auth/logout-all el backend revoca sesiones, limpia cookies y redirige a "/login"
```

---

### `US_09` — Recuperación de Contraseña (Autoservicio y Asistida por Jefatura)
> **Como** usuario que olvidó su contraseña (o Jefa asistiendo a personal de su jurisdicción), **quiero** restablecerla mediante un enlace temporal de un solo uso **para** recuperar acceso sin enviar contraseñas por correo.

```gherkin
Característica: Recuperación segura de contraseña (US_09)
  Como usuario de SIMA o Jefa de Auditoría
  Quiero restablecer contraseñas mediante enlaces temporales de un solo uso
  Para recuperar el acceso con trazabilidad y protección anti-enumeración

  Escenario: Solicitud autoservicio sin enumeración de correos
    Dado que un visitante ingresa un correo en "/recuperar-password"
    Cuando ejecuta POST /api/v1/auth/recuperar-password
    Entonces el backend responde siempre HTTP 200 con mensaje genérico
    Y solo si el correo pertenece a un usuario "ACTIVO" crea TokenRecuperacion (hash SHA-256, 30 min) y envía el correo vía IMailPort
    Y no envía ningún correo si el usuario no existe o está "INACTIVO"

  Escenario: Pre-validación y restablecimiento exitoso con revocación global
    Dado que un usuario activo abre "/restablecer-password?token=..."
    Cuando el frontend limpia el token de la URL y ejecuta POST /api/v1/auth/restablecer-password/validar con { token }
    Entonces el backend responde HTTP 200 con { valido: true } sin exponer PII
    Y al enviar POST /api/v1/auth/restablecer-password con { token, nueva_password }
    Entonces el backend actualiza password_encriptada, marca el token como usado, reinicia intentos_fallidos y bloqueado_hasta, incrementa token_version y revoca todas las sesiones activas
    Y al intentar reutilizar el mismo token responde HTTP 401 (TOKEN_INVALIDO_O_EXPIRADO)

  Escenario: Envío de enlace de recuperación asistido por la Jefa
    Dado que "JEFA_1" gestiona a un Contralor activo de su jurisdicción
    Cuando ejecuta POST /api/v1/personal/usuarios/{usuarioId}/enviar-recuperacion
    Entonces el backend invalida tokens previos del usuario, genera un nuevo TokenRecuperacion con solicitado_por_usuario_id = JEFA_1 y envía el correo
    Y si "JEFA_2" intenta invocarlo sobre ese usuario responde HTTP 403 (ACCESO_DENEGADO)
```

---

### `US_10` — Registro Privado por Invitación
> **Como** Jefa Titular (o Contralor General), **quiero** emitir, reenviar y revocar invitaciones privadas de registro **para** incorporar personal autorizado sin abrir registro público.

```gherkin
Característica: Registro privado exclusivamente por invitación (US_10)
  Como rol superior autorizado (JEFA o CONTRALOR_GENERAL)
  Quiero emitir, reenviar y revocar invitaciones de registro
  Para controlar el alta de cuentas en SIMA

  Escenario: Emisión, validación, aceptación y auto-login de invitación
    Dado que "JEFA_1" tiene el centro "CUCEA" vacante de Contralor Titular
    Cuando ejecuta POST /api/v1/personal/invitaciones con nombre_completo, correo, rol = "CONTRALOR" y centro_id = CUCEA
    Entonces el backend crea InvitacionUsuario en "PENDIENTE" (hash SHA-256, 72h), envía correo con "/invitacion?token=..." y registra "INVITACION_ENVIADA"
    Y cuando el invitado abre el enlace, el frontend limpia la URL y ejecuta POST /api/v1/auth/invitaciones/validar recibiendo sus datos de solo lectura
    Y cuando envía su contraseña a POST /api/v1/auth/invitaciones/aceptar
    Entonces el backend crea Usuario (ACTIVO), Contralor (centro_id = CUCEA), registro inicial en HistorialAsignacionCentro, marca la invitación "ACEPTADA", emite cookies HttpOnly y responde HTTP 201 con { usuario }

  Escenario: Protección contra conflictos de centro ocupado, duplicados y dominio no permitido
    Dado que "CUCEI" tiene titular activo y existe un usuario INACTIVO con correo "patricia@academicos.udg.mx"
    Cuando "JEFA_1" intenta invitar un Contralor a "CUCEI" responde HTTP 409 (CENTRO_CON_CONTRALOR_ACTIVO)
    Y cuando intenta invitar a "patricia@academicos.udg.mx" responde HTTP 409 (USUARIO_EXISTENTE_INACTIVO) con detalles.usuario_id
    Y si el centro de una invitación pendiente se ocupa antes de aceptarla, POST /api/v1/auth/invitaciones/aceptar responde HTTP 409 (CENTRO_CON_CONTRALOR_ACTIVO)
    Y si ALLOWED_EMAIL_DOMAINS = "academicos.udg.mx" e invita a "externo@gmail.com" responde HTTP 400 (DOMINIO_CORREO_NO_PERMITIDO)

  Escenario: Reenvío y revocación de invitación pendiente
    Dado que existe una invitación PENDIENTE emitida por "JEFA_1" con token T1
    Cuando ejecuta POST /api/v1/personal/invitaciones/{invitacionId}/reenviar
    Entonces el backend rota token_hash a T2, reinicia expira_en (+72h), invalida T1 y reenvía el correo
    Y cuando ejecuta POST /api/v1/personal/invitaciones/{invitacionId}/revocar la invitación pasa a "REVOCADA" y T2 devuelve HTTP 401 (TOKEN_INVALIDO_O_EXPIRADO)
```

---

### `US_11` — Gobernanza de Datos por Centro Universitario y Aislamiento Multi-Jefa / Multi-Centro
> **Como** Contralor o Jefa Titular, **quiero** que el acceso a POAs, actividades, evidencias, dashboards y catálogos dependa exclusivamente del Centro Universitario y su Jefatura **para** garantizar continuidad ante rotaciones y cero fugas de información.

```gherkin
Característica: Gobernanza centrada en Centro Universitario (US_11)
  Como usuario operativo de SIMA
  Quiero que todos los módulos validen acceso vía CentroUniversitario y ScopeSeguridadPrisma
  Para que los expedientes pertenezcan al plantel y no se arrastren al rotar personal

  Escenario: Auto-creación idempotente de POA BORRADOR y Dashboard de centro vacío
    Dado que el Contralor de "CUCS" no tiene POA del año fiscal vigente
    Cuando consulta GET /api/v1/poas/mi-poa-actual
    Entonces el backend crea atómicamente (upsert por [centro_id, anio_fiscal]) un POA vacío en "BORRADOR" y responde HTTP 200
    Y GET /api/v1/dashboard/contralor/kpis devuelve clave y nombre reales de "CUCS" aun con 0 subactividades

  Escenario: Aislamiento estricto en catálogos y validación de auditores al armar POA
    Dado que "CUCEI" tiene a Auditor 1 y "CUVALLES" tiene a Auditor 2
    Cuando el Contralor de "CUCEI" consulta GET /api/v1/auditores recibe únicamente auditores activos de "CUCEI"
    Y si envía a Auditor 2 en POST /api/v1/poas/{poaId}/actividades o PATCH /api/v1/actividades/{id}/ficha-tecnica el backend responde HTTP 403 (ACCESO_DENEGADO)
    Y cuando "JEFA_1" consulta GET /api/v1/catalogos/centros recibe únicamente centros donde jefa_id = JEFA_1

  Escenario: Trazabilidad inmutable de envíos y dictamen en centro vacante
    Dado que Contralor A envió V1 de una subactividad en "CUCEI" y luego "CUCEI" quedó sin Contralor Titular
    Cuando "JEFA_1" consulta vista-supervision y versiones/{v1Id} y emite dictamen
    Entonces puede dictaminar normalmente con contralor_nombre = null y V1 conserva inmutable a Contralor A en "enviado_por"
```

---

### `US_12` — Gestión de Personal, Rotación Bienal (`A ↔ B`), Bajas y Reactivación (Rol Jefatura)
> **Como** Jefa Titular, **quiero** gestionar centros, titulares, auditores, intercambios directos `A ↔ B`, bajas lógicas y reactivaciones desde `/jefa/usuarios` **para** operar las rotaciones bienales con efecto inmediato y trazabilidad completa.

```gherkin
Característica: Gestión de personal, rotaciones bienales y bajas (US_12)
  Como Jefa Titular
  Quiero administrar adscripciones y vigencias de Contralores y Auditores de mis planteles
  Para ejecutar rotaciones y bajas con efecto inmediato sin perder historial

  Escenario: Traslado de Contralor a centro vacante con cambio inmediato de visibilidad
    Dado que Contralor A está en "CUCEI" y "CUCEA" está vacante (ambos bajo "JEFA_1")
    Cuando "JEFA_1" ejecuta PATCH /api/v1/personal/usuarios/{contralorAId}/centro con { centro_id: CUCEA }
    Entonces se actualiza Contralor.centro_id = CUCEA, se cierra HistorialAsignacionCentro en CUCEI, se abre en CUCEA y se incrementa token_version
    Y Contralor A recibe de inmediato HTTP 403 (ACCESO_DENEGADO) en "CUCEI" y visualiza el POA de "CUCEA"

  Escenario: Intercambio directo atómico entre dos Contralores (A ↔ B)
    Dado que Contralor A está en "CUCEI" y Contralor B en "CUVALLES" (ambos bajo "JEFA_1")
    Cuando "JEFA_1" ejecuta POST /api/v1/personal/contralores/intercambiar con { contralor_a_usuario_id, contralor_b_usuario_id }
    Entonces el backend intercambia ambos centros atómicamente sin colisión de unicidad, actualiza historiales, incrementa ambos token_version y registra "CONTRALORES_INTERCAMBIADOS"

  Escenario: Usuario activo temporalmente sin centro asignado
    Dado que "JEFA_1" envía centro_id = null para Contralor A
    Cuando Contralor A consulta GET /api/v1/auth/me recibe centro = null y el frontend muestra "/sin-centro"
    Y cualquier consulta a POA, Dashboard o Actividades devuelve HTTP 403 (SIN_CENTRO_ASIGNADO)

  Escenario: Baja lógica, preservación histórica, historial de adscripciones y reactivación
    Dado que "JEFA_1" ejecuta POST /api/v1/personal/usuarios/{id}/inhabilitar con motivo_baja (>= 10 chars)
    Entonces el usuario pasa a "INACTIVO", centro_id = null, se cierra su historial, se revocan todas sus sesiones y cualquier petición activa falla con HTTP 401 (CUENTA_INACTIVA)
    Y GET /api/v1/personal/usuarios/{id}/historial-centros muestra todas sus fechas de entrada y salida intactas
    Y al ejecutar POST /api/v1/personal/usuarios/{id}/reactivar vuelve a "ACTIVO" conservando su historial

  Escenario: Traslado de Auditor y aislamiento Multi-Jefa
    Dado que Auditor 1 está en "CUCEI" asignado a una actividad de un POA BORRADOR y otra de un POA AUTORIZADO
    Cuando "JEFA_1" traslada a Auditor 1 a "CUVALLES"
    Entonces se desvincula del POA BORRADOR, se conserva su mención en el POA AUTORIZADO (sin acceso operativo) y aparece en GET /api/v1/auditores de "CUVALLES"
    Y si "JEFA_2" intenta consultar o modificar personal de "JEFA_1" responde HTTP 403 (ACCESO_DENEGADO)
```

---

### `US_13` — Base de Gobernanza Global de Centros, Bootstrap Piloto, Node 24 y Quality Gates CI
> **Como** Contralor General y equipo de despliegue, **quiero** contar con los endpoints base de centros/jefaturas, `bootstrap.ts` idempotente, contenedores en Node 24 y pruebas E2E en CI **para** dejar SIMA preparado para el entorno piloto en VM.

```gherkin
Característica: Base de Contralor General, Bootstrap de Producción y Node 24 (US_13)
  Como Contralor General y equipo de ingeniería
  Quiero gestionar centros en backend, sembrar entornos limpios y correr pruebas E2E en Node 24
  Para desplegar el piloto institucional de forma reproducible y segura

  Escenario: Alta y administración de Centros Universitarios y asignación de Jefatura
    Dado un usuario autenticado con rol "CONTRALOR_GENERAL"
    Cuando invoca POST /api/v1/centros con { nombre, clave } únicos
    Entonces el backend crea el CentroUniversitario (activo = true) y registra "CENTRO_CREADO"
    Y al invocar PATCH /api/v1/centros/{centroId}/jefa con { jefa_usuario_id } asigna la jurisdicción y registra "CENTRO_JEFA_ASIGNADA"
    Y si una "JEFA" o "CONTRALOR" invoca estos endpoints responde HTTP 403 (ROL_INVALIDO)

  Escenario: Bootstrap idempotente de producción y validación en Node 24 + CI
    Dado un PostgreSQL limpio con BOOTSTRAP_ADMIN_* configuradas
    Cuando se ejecuta prisma/bootstrap.ts múltiples veces
    Entonces garantiza un único usuario CONTRALOR_GENERAL (con hash bcrypt) sin duplicados ni datos ficticios de dev
    Y los 4 Dockerfiles construyen sobre node:24-alpine y el pipeline CI pasa lint, unit tests, E2E y build
```

---

## 8. Matriz de Pruebas Automatizadas (Nivel 1 y Nivel 2)

### 8.1 Nivel 1 — Pruebas Unitarias Puras (`npm --prefix backend test`)
1. `src/domain/auth/politica-credenciales.util.spec.ts` — Normalización de correo, `ALLOWED_EMAIL_DOMAINS`, política de contraseñas y bloqueo por 5 fallos.
2. `src/domain/personal/invitacion.entity.spec.ts` — Reglas de jerarquía de invitación, rotación en reenvío e inmutabilidad de estados terminales.
3. `src/domain/poa/poa-gobernanza.spec.ts` + actualización de `subactividad-dictamen.spec.ts` — Autorización por `centroId`, centros vacantes, fix `auditoresUsuariosIds` y `enviadoPorUsuarioId`.
4. `src/core/guards/jwt.guard.spec.ts` — Extracción cookie/Bearer, `CUENTA_INACTIVA`, `SESION_REVOCADA` (`token_version`), `SIN_CENTRO_ASIGNADO` vs. `@AllowWithoutCenter()` y validación anti-CSRF.

### 8.2 Nivel 2 — Pruebas E2E con `supertest` + PostgreSQL (`npm --prefix backend run test:e2e`)
Ejecutadas con `--runInBand`, `InMemoryMailSpy` sobrescribiendo `IMailPort`, y *cookie jars* reales por rol:
1. `test/auth-session.e2e-spec.ts` — Login + cookies `HttpOnly`, rotación y detección de reuso de Refresh Token (`401 SESION_REVOCADA`), bloqueo `429` tras 5 fallos, `cambiar-password` y recuperación autoservicio anti-enumeración.
2. `test/invitaciones.e2e-spec.ts` — Emisión → captura de token → `validar` → `aceptar` con auto-login, carrera `409 CENTRO_CON_CONTRALOR_ACTIVO`, `409 USUARIO_EXISTENTE_INACTIVO`, `400 DOMINIO_CORREO_NO_PERMITIDO`, reenvío y revocación.
3. `test/gobernanza-rotacion.e2e-spec.ts` — Intercambio `A ↔ B` con cambio instantáneo de acceso (`403` en centro previo / `200` en nuevo), desasignación (`403 SIN_CENTRO_ASIGNADO`), baja lógica + preservación de `enviado_por` + reactivación, traslado de auditor (BORRADOR vs. AUTORIZADO), auto-POA `BORRADOR`, aislamiento de catálogos e IDOR Multi-Jefa (`JEFA_1` vs. `JEFA_2`).
4. `test/centros-contralor-general.e2e-spec.ts` — CRUD base de centros y asignación de Jefa (`CONTRALOR_GENERAL`) y bloqueo `403` a roles inferiores.

---

## 9. Referencia de Prototipos UI Aprobados (`./mocks/`)

| Archivo | Pantalla / Componente | Historias cubiertas |
| :--- | :--- | :--- |
| `01-login.html` | `/login` (normal, loading, `401` clave/inactiva, `429` bloqueo, sesión expirada, `?reset=success`) | `US_08` |
| `02-recuperacion-contrasena.html` | `/recuperar-password` (formulario, loading, `400`, `429`, confirmación genérica `200`) | `US_09` |
| `03-restablecer-contrasena.html` | `/restablecer-password` (validando, formulario + checklist, `400`, `401` expirado, éxito `200`) | `US_09` |
| `04-activar-cuenta.html` | `/invitacion` (validando, con centro, sin centro, rol Jefa, `409` ocupado, `401` inválida) | `US_10` |
| `05-usuario-sin-centro.html` | `/sin-centro` (Contralor/Auditor, `403` redirigido, botón *Verificar asignación*) | `US_12` |
| `06-gestion-usuarios-centros.html` | `/jefa/usuarios` (3 pestañas, estados vacíos, 8 modales: asignar bidireccional, invitar + conflictos, gestionar plantel ocupado/vacante, intercambio `A ↔ B`, inhabilitar, reactivar, historial, confirmaciones) | `US_09`, `US_10`, `US_12` |
| `07-perfil-y-cambiar-password.html` | Dropdown en `HeaderPoa.tsx`, `ModalCambiarPassword` y `ModalConfirmarLogoutGlobal` | `US_08` |