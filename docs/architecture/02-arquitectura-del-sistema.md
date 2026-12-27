# 02 — Arquitectura del Sistema e Infraestructura Técnica

Este documento describe la topología técnica de **Silverback (SIMA)**, la arquitectura interna del backend, el modelo de seguridad y autenticación, la estrategia de almacenamiento de objetos y los límites de diseño que deben preservarse al escalar el proyecto.

---

## 1. Stack Tecnológico Oficial

| Capa | Tecnología / Versión | Notas operativas |
| :--- | :--- | :--- |
| **Backend** | Node.js 24 Alpine, NestJS `11.x`, TypeScript `5.7` | Prefijo global `/api/v1`, `ValidationPipe` estricto (`whitelist`, `forbidNonWhitelisted`, `transform`), `cookie-parser`, `@nestjs/jwt`, `@nestjs/throttler`, `nodemailer`. |
| **ORM y Base de Datos** | Prisma `7.8` (`@prisma/adapter-pg`), PostgreSQL `15-alpine` | Migraciones SQL versionadas en `backend/prisma/migrations/`, `seed.ts` (desarrollo) y `bootstrap.ts` (producción/piloto). |
| **Almacenamiento S3** | SeaweedFS (`chrislusf/seaweedfs:latest`) + AWS SDK v3 (`@aws-sdk/client-s3`) | Interfaz S3 compatible 100 % con AWS S3/GCP; cambio a nube en producción sin modificar código de negocio. |
| **Correo Saliente** | `IMailPort` (`SmtpMailAdapter` + `nodemailer`) / **Mailpit** en local | Mailpit (`:1025` SMTP / `:8025` Web UI) captura correos de invitación y recuperación en desarrollo; `InMemoryMailSpy` en E2E. |
| **Frontend** | Next.js `16.x` (standalone build), React `19.x`, TypeScript, Tailwind CSS `4.x`, Zustand `5.x` | Cliente desacoplado con `middleware.ts` server-side y cookies `HttpOnly`; consume `/api/v1` (o Stoplight Prism en modo Contract-First). |
| **Documentación API y Mocks** | `@nestjs/swagger` (`openapi-spec.json`) + OpenAPI 3.0.3 YAML + Stoplight Prism 5 | Mock server en Docker (puerto `4010`) para desarrollo paralelo Frontend/Backend. |
| **Pruebas y Calidad** | Jest `30.x`, `ts-jest`, `supertest`, ESLint `9.x`, Prettier | Pruebas Nivel 1 (dominio/guards) y Nivel 2 (E2E contra PostgreSQL real) como *Quality Gates* en CI. |
| **Contenerización / CI** | Docker, Docker Compose, GitHub Actions, GHCR (`ghcr.io`) | Multi-stage builds sobre `node:24-alpine` con usuarios no-root (`nestjs` / `nextjs`). |

---

## 2. Topología de Contenedores (Entorno de Desarrollo)

Definida en `docker-compose.yml` sobre la red puente `silverback_network`:

```text
Navegador (Usuario / Desarrollador)
  ├── http://localhost:3001  ──▶ frontend   (Next.js dev, interno :3000)
  ├── http://localhost:3000  ──▶ backend    (NestJS API + Swagger en /api/docs)
  ├── http://localhost:4010  ──▶ api_mock   (Stoplight Prism — perfil opcional `mock`)
  ├── http://localhost:8025  ──▶ mailpit    (Interfaz Web SMTP local — correos de invitación y recuperación)
  ├── http://localhost:9000  ──▶ s3_storage (SeaweedFS API S3 — PUT/GET Pre-Signed URLs)
  └── http://localhost:9001  ──▶ s3_storage (SeaweedFS Filer Web UI)

Comunicación interna contenedor-a-contenedor:
  backend ──▶ db:5432          (PostgreSQL 15)
  backend ──▶ s3_storage:8333  (HeadBucket, HeadObject, DeleteObject, PutBucketCors)
  backend ──▶ mailpit:1025     (Envío SMTP vía IMailPort / SmtpMailAdapter)
```

> **Nota crítica para despliegue en Máquina Virtual (Producción):** El reverse proxy (Nginx/Caddy) deberá servir Frontend (`/`) y Backend (`/api/v1`) bajo el mismo dominio *first-party* con HTTPS (para cookies `HttpOnly; Secure; SameSite=Lax`), y exponer el endpoint público de SeaweedFS bajo HTTPS (`S3_PUBLIC_ENDPOINT`) con reglas CORS restringidas al dominio de producción (`S3_CORS_ALLOWED_ORIGINS`).

---

## 3. Arquitectura Interna del Backend (Clean Architecture + DDD + Hexagonal)

El backend en `backend/src/` se organiza en cinco capas con flujo de dependencias estrictamente hacia adentro (`infrastructure → application → domain`):

```text
backend/src/
├── domain/          # Núcleo de negocio puro (cero dependencias de NestJS/Prisma/AWS)
│   ├── actividad/   # Agregados: ActividadEntity, SubactividadEntity, EntregaSubActividadEntity, EvidenciaEntity, ObservacionEntity + repositorios + reglas-archivo.util.ts
│   ├── poa/         # Agregado PoaEntity, EstadosPoa, Value Objects
│   ├── auth/        # politica-credenciales.util.ts (normalización, dominios, política de password, enfriamiento)
│   ├── personal/    # InvitacionEntity, GestionPersonalDomainService (traslados, intercambio A<->B, bajas)
│   ├── roles/       # Roles, Permisos, PERMISOS_POR_DEFECTO, Actor, ActorFactory
│   ├── semaforo/    # SemaforoService (cálculo de riesgo de vencimiento)
│   ├── kpi/         # CalculadoraKpiService (métricas puras para dashboards)
│   ├── codigos/     # CodigoDeViolacion (catálogo tipado UPPER_SNAKE_CASE)
│   ├── excepciones/ # ReglaNegocioException, ValidacionIntegridadException, RecursoNoEncontradoException
│   └── shared/      # TransactionHandle, autorizacion.utils.ts
├── core/            # Infraestructura transversal de NestJS
│   ├── auth/        # Módulo de autenticación real (cookies HttpOnly, refresh rotativo, recuperación, invitaciones)
│   ├── mail/        # MailModule + SmtpMailAdapter (implementa IMailPort)
│   ├── bitacora/    # BitacoraModule + PrismaBitacoraSeguridadRepository (implementa IBitacoraSeguridadPort)
│   ├── guards/      # JwtAuthGuard (validación en vivo + CSRF), PermisosGuard
│   ├── decorators/  # @RequirePermissions, @UsuarioActual, @AllowWithoutCenter
│   ├── filters/     # DominioExceptionFilter, PrismaClientExceptionFilter
│   ├── interfaces/  # IUnitOfWork, IStoragePort, IMailPort, IBitacoraSeguridadPort, SesionUsuario, ContextoSeguridadUsuario, Mapper
│   ├── common/      # DTOs compartidos (PaginacionQueryDto, HttpErrorDto, EliminacionCorrecta)
│   └── utils/       # Traductores Prisma ↔ Dominio, DateFormatterUtil, TiempoFormatoUtil
├── prisma/          # PrismaService, PrismaUnitOfWork, ScopeSeguridadPrisma, PrismaModule
├── storage/         # S3StorageAdapter (implementa IStoragePort), StorageModule
└── modules/         # Bounded contexts / Módulos de aplicación
    ├── personal/    # Gestión de personal, invitaciones, rotaciones bienales A<->B, bajas y reactivación
    ├── actividades/ # Gestión de Actividades, Subactividades, Ejecución/Evidencias y Supervisión/Dictamen
    ├── poas/        # Ciclo de vida de POAs (auto-creación BORRADOR) y supervisión de centros
    ├── dashboard/   # KPIs de Contralor, Jefatura y Rezago
    ├── centros/     # Consulta de POA por centro y administración global de centros/jefaturas (CONTRALOR_GENERAL)
    ├── catalogo/    # Banco de actividades/subactividades y centros filtrados por jurisdicción
    ├── auditores/   # Listado de auditores activos adscritos al centro vigente
    └── garbage-collector/ # CronJob (@nestjs/schedule) que purga evidencias PENDIENTE, sesiones/tokens vencidos y expira invitaciones
```

### Patrones Estructurales Obligatorios
1. **Separación CQRS ligera (Commands vs. Queries):**
   - **Escrituras (Commands):** Reconstruyen el agregado desde `I*Repository` dentro de `IUnitOfWork.ejecutarTransaccion(tx)`, ejecutan las invariantes en la entidad de dominio y persisten atómicamente (incluyendo escritura en `BitacoraSeguridad` cuando aplique).
   - **Lecturas (Queries):** Consultan directamente a través de `I*QueryRepository` con `select` minimalista de Prisma, aplicando `ScopeSeguridadPrisma`, y proyectan resultados mediante `*ResponseMapper`.
2. **Inyección de Contexto de Seguridad en el Dominio:** Cuando una entidad opera como Agregado Raíz (`PoaEntity`, `ActividadEntity`, `SubactividadEntity`), el repositorio hidrata los metadatos de jurisdicción basados en el Centro Universitario (`centroId`, `poaEstado`, `idUsuarioJefaCentro`, `auditoresUsuariosIds`, `centroClave`, `anioFiscal`, `ultimaVersionEntrega`). Si se invoca una regla sin hidratar ese contexto, la entidad falla rápido (*fail-fast*).
3. **Segregación de Servicios y Controladores por Sub-flujo:** Para evitar clases monolíticas (>25 KB), los flujos diferenciados dentro de un mismo módulo se separan en controladores, servicios y repositorios especializados.

---

## 4. Modelo de Seguridad, Autenticación y Aislamiento (Multi-Centro / Multi-Jefa)

La seguridad opera en **cuatro capas defensivas**:

1. **Transporte y Protección CSRF:**
   - Cookies `HttpOnly`, `SameSite=Lax` (`Secure` en producción): `sb_access_token` (JWT, 15 min) y `sb_refresh_token` (opaco rotativo con detección de reuso por `familia_id`, `Path=/api/v1/auth`, 7d / 30d configurables en `.env`).
   - CORS restringido a `CORS_ALLOWED_ORIGINS` con `credentials: true` y validación del header `X-Requested-With: Silverback` en mutaciones por cookie.
   - Rate limiting en rutas públicas de auth (`@nestjs/throttler`) + enfriamiento de 15 min tras 5 fallos consecutivos.
   - Los tokens de invitación y recuperación se transportan en el cuerpo JSON (`POST`, `Cache-Control: no-store`), nunca en la URL de la API, y se persisten únicamente como hash SHA-256.
2. **Capa HTTP — Autenticación en Vivo (`JwtAuthGuard`):**
   - Lee `sb_access_token` (o fallback `Bearer`). Valida firma y ejecuta una consulta indexada mínima en PostgreSQL verificando `estado === ACTIVO`, `token_version` coincidente y `centro_id` vigente.
   - Rechaza con `403 SIN_CENTRO_ASIGNADO` a Contralores/Auditores con `centro_id === null` en cualquier endpoint operativo que no tenga `@AllowWithoutCenter()`.
3. **Capa HTTP — Permisos (`PermisosGuard` + `@RequirePermissions`):** Evalúa con lógica `OR` contra `PERMISOS_POR_DEFECTO`.
4. **Capa de Dominio / Consulta — Protección IDOR (`ScopeSeguridadPrisma`):**
   - `CONTRALOR_GENERAL`: acceso global de gobernanza.
   - `JEFA`: solo recursos donde `centro.jefa.usuario_id === ctx.usuarioId` (y personal sin centro/inactivo vinculado por su último historial o invitación emitida).
   - `CONTRALOR`: solo recursos donde `poa.centro_id === ctx.centroId`.
   - `AUDITOR`: solo actividades donde `poa.centro_id === ctx.centroId` **y** figure en `ActividadAuditor`.

---

## 5. Manejo Centralizado de Excepciones

Los casos de uso lanzan exclusivamente excepciones del dominio (`src/domain/excepciones/`); `DominioExceptionFilter` traduce cada excepción a respuestas HTTP estandarizadas (`HttpErrorDto`) usando `CodigoDeViolacion` en `UPPER_SNAKE_CASE`:

| Excepción / `CodigoDeViolacion` | HTTP Status | Uso |
| :--- | :---: | :--- |
| `ReglaNegocioException` (`CREDENCIALES_INVALIDAS`, `CUENTA_INACTIVA`, `SESION_REVOCADA`, `TOKEN_INVALIDO_O_EXPIRADO`) | `401 Unauthorized` | Fallo de login, cuenta inhabilitada, sesión/refresh revocado o token de invitación/recuperación inválido. |
| `ReglaNegocioException` (`ROL_INVALIDO`, `ACCESO_DENEGADO`, `SIN_CENTRO_ASIGNADO`) | `403 Forbidden` | Rol sin permiso, violación IDOR o usuario activo sin plantel asignado. |
| `RecursoNoEncontradoException` | `404 Not Found` | UUID inexistente o sin relación válida (`subActividadId`, `versionId`, `archivoId`, `usuarioId`, `invitacionId`, `centroId`). |
| `ReglaNegocioException` (`CONFLICTO_CONCURRENCIA`, `CONFIRMACION_SALVEDADES_REQUERIDA`, `CORREO_YA_REGISTRADO`, `USUARIO_EXISTENTE_INACTIVO`, `INVITACION_PENDIENTE_EXISTENTE`, `CENTRO_CON_CONTRALOR_ACTIVO`, `ENTIDAD_REPETIDA`) | `409 Conflict` | Doble dictamen concurrente, salvedades sin confirmar, conflictos de invitación/centro ocupado o unicidad (`detalles` opcional). |
| `ReglaNegocioException` (`CUENTA_BLOQUEADA_TEMPORALMENTE`) | `429 Too Many Requests` | 5 intentos fallidos consecutivos de login (15 min) o exceso de límite en `@nestjs/throttler`. |
| `ValidacionIntegridadException` / `ReglaNegocioException` (resto de códigos: `ESTADO_INVALIDO`, `DATOS_INSUFICIENTES`, `FECHA_INVALIDA`, `PASSWORD_DEBIL`, `DOMINIO_CORREO_NO_PERMITIDO`, `ARCHIVO_INVALIDO`, `ARCHIVO_NO_SUBIDO`) | `400 Bad Request` | Validación de integridad de POA, transición de estado inválida, contraseña débil, dominio restringido o archivo inválido. |
| `PrismaClientExceptionFilter` | `409` / `404` / `400` | Traduce errores conocidos de Prisma (`P2002`, `P2025`, etc.). |

---

## 6. Arquitectura de Almacenamiento Directo S3 / SeaweedFS

Para evitar saturar la memoria y el ancho de banda de NestJS con archivos de hasta 50 MB, las transferencias binarias se realizan **directamente entre el navegador y el almacenamiento S3** mediante URLs pre-firmadas (SigV4):

1. **Doble cliente S3 (`S3StorageAdapter`):**
   - `internalClient` apunta a `S3_ENDPOINT` (`http://s3_storage:8333`) para operaciones internas (`HeadBucket`, `CreateBucket`, `PutBucketCors`, `HeadObject`, `DeleteObject`, `DeleteObjects`).
   - `publicSignerClient` apunta a `S3_PUBLIC_ENDPOINT` (`http://localhost:9000` en dev) para generar firmas criptográficas válidas para el `Host` que ve el navegador.
   - Ambos deshabilitan checksums automáticos (`requestChecksumCalculation: 'WHEN_REQUIRED'`) para no romper subidas `PUT` crudas desde el navegador.
2. **Ciclo de vida de evidencias (3 fases + Garbage Collector):**
   - `POST .../pre-firma`: valida peso (<= 50 MB) y lista blanca MIME (`reglas-archivo.util.ts`), sanitiza nombre, preasigna prefijo por versión destino (`<centro>/<anio>/<subActividadId>/v<version>/<archivoId>-<nombre>`) y crea registro en `PENDIENTE`.
   - `PUT <upload_url>`: navegador sube binario crudo directamente a SeaweedFS/S3.
   - `POST .../confirmar`: backend ejecuta `HeadObject` validando existencia y coincidencia exacta de `peso_bytes`, pasando el registro a `BORRADOR`.
   - `POST .../enviar-revision`: consolida las evidencias `BORRADOR` en una `EntregaSubActividad` inmutable (registrando `enviado_por_usuario_id`) cambiando su estado a `ENVIADO`.
   - **Garbage Collector (`@nestjs/schedule`):** purga periódicamente archivos abandonados en `PENDIENTE` (S3 + PostgreSQL), sesiones/tokens vencidos y marca invitaciones expiradas.
3. **Descarga vs. Previsualización `inline`:**
   - `?modo=attachment` (default): firma `ResponseContentDisposition: attachment; filename="..."`.
   - `?modo=inline`: firma `ResponseContentDisposition: inline; filename="..."` + `ResponseContentType: <tipo_mime>` para renderizar PDFs directamente en el navegador.
4. **Reserva de prefijo para Oficios (Sprint 5):** Los oficios de arranque de auditorías usarán el prefijo `/<centro>/<anio>/<subActividadId>/oficios/<archivoId>-<nombre>` sobre el mismo `IStoragePort`.