# 02 — Arquitectura del Sistema e Infraestructura Técnica

Este documento describe la topología técnica de **Silverback**, la arquitectura interna del backend, el modelo de seguridad, la estrategia de almacenamiento de objetos y los límites de diseño que deben preservarse al escalar el proyecto.

---

## 1. Stack Tecnológico Oficial

| Capa | Tecnología / Versión | Notas operativas |
| :--- | :--- | :--- |
| **Backend** | Node.js 20 Alpine, NestJS `11.x`, TypeScript `5.7` | Prefijo global `/api/v1`, `ValidationPipe` estricto (`whitelist`, `forbidNonWhitelisted`, `transform`). |
| **ORM y Base de Datos** | Prisma `7.8` (`@prisma/adapter-pg`), PostgreSQL `15-alpine` | Migraciones SQL versionadas en `backend/prisma/migrations/` y `seed.ts` reproducible. |
| **Almacenamiento S3** | SeaweedFS (`chrislusf/seaweedfs:latest`) + AWS SDK v3 (`@aws-sdk/client-s3`) | Interfaz S3 compatible 100 % con AWS S3/GCP; cambio a nube en producción sin modificar código de negocio. |
| **Frontend** | Next.js (standalone build), TypeScript, Tailwind CSS, Zustand | Cliente desacoplado; consume `/api/v1` (o Stoplight Prism en modo Contract-First). |
| **Documentación API y Mocks** | `@nestjs/swagger` (`openapi-spec.json`) + OpenAPI 3.0 YAML + Stoplight Prism 5 | Mock server en Docker (puerto `4010`) para desarrollo paralelo Frontend/Backend. |
| **Pruebas y Calidad** | Jest `30.x`, `ts-jest`, `supertest`, ESLint `9.x`, Prettier | Reglas estrictas contra `any` y asignaciones inseguras. |
| **Contenerización / CI** | Docker, Docker Compose, GitHub Actions, GHCR (`ghcr.io`) | Multi-stage builds con usuarios no-root (`nestjs` / `nextjs`). |

---

## 2. Topología de Contenedores (Entorno de Desarrollo)

Definida en `docker-compose.yml` sobre la red puente `silverback_network`:

```text
Navegador (Usuario / Desarrollador)
  ├── http://localhost:3001  ──▶ frontend (Next.js dev, interno :3000)
  ├── http://localhost:3000  ──▶ backend  (NestJS API + Swagger en /api/docs)
  ├── http://localhost:4010  ──▶ api_mock (Stoplight Prism — perfil opcional `mock`)
  ├── http://localhost:9000  ──▶ s3_storage (SeaweedFS API S3 — PUT/GET Pre-Signed URLs)
  └── http://localhost:9001  ──▶ s3_storage (SeaweedFS Filer Web UI)

Comunicación interna contenedor-a-contenedor:
  backend ──▶ db:5432          (PostgreSQL 15)
  backend ──▶ s3_storage:8333  (HeadBucket, HeadObject, DeleteObject, PutBucketCors)
```

> **Nota crítica para despliegue en Máquina Virtual (Producción):** El reverse proxy (Nginx/Caddy) deberá exponer el endpoint público de SeaweedFS bajo HTTPS (`S3_PUBLIC_ENDPOINT`) con reglas CORS restringidas al dominio de producción (`S3_CORS_ALLOWED_ORIGINS`) para evitar errores de *Mixed Content* y bloqueos `PUT`/`GET` desde el navegador.

---

## 3. Arquitectura Interna del Backend (Clean Architecture + DDD + Hexagonal)

El backend en `backend/src/` se organiza en cinco capas con flujo de dependencias estrictamente hacia adentro (`infrastructure → application → domain`):

```text
backend/src/
├── domain/          # Núcleo de negocio puro (cero dependencias de NestJS/Prisma/AWS)
│   ├── actividad/   # Agregados: ActividadEntity, SubactividadEntity, EntregaSubActividadEntity, EvidenciaEntity, ObservacionEntity + repositorios (interfaces) + utils/reglas-archivo.util.ts
│   ├── poa/         # Agregado PoaEntity, EstadosPoa, Value Objects
│   ├── roles/       # Roles, Permisos, PERMISOS_POR_DEFECTO, Actor, ActorFactory
│   ├── semaforo/    # SemaforoService (cálculo de riesgo de vencimiento)
│   ├── kpi/         # CalculadoraKpiService (métricas puras para dashboards)
│   ├── codigos/     # CodigoDeViolacion (catálogo tipado de reglas violadas)
│   ├── excepciones/ # ReglaNegocioException, ValidacionIntegridadException, RecursoNoEncontradoException
│   └── shared/      # TransactionHandle, autorizacion.utils.ts
├── core/            # Infraestructura transversal de NestJS
│   ├── auth/        # Módulo de autenticación (actualmente stub; Sprint 4 implementa JWT real)
│   ├── guards/      # JwtAuthGuard, PermisosGuard
│   ├── decorators/  # @RequirePermissions, @UsuarioActual
│   ├── filters/     # DominioExceptionFilter, PrismaClientExceptionFilter
│   ├── interfaces/  # IUnitOfWork, IStoragePort, SesionUsuario, Mapper
│   ├── common/      # DTOs compartidos (PaginacionQueryDto, HttpErrorDto, EliminacionCorrecta)
│   └── utils/       # Traductores Prisma ↔ Dominio, DateFormatterUtil, TiempoFormatoUtil
├── prisma/          # PrismaService, PrismaUnitOfWork, PrismaModule
├── storage/         # S3StorageAdapter (implementa IStoragePort), StorageModule
└── modules/         # Bounded contexts / Módulos de aplicación
    ├── actividades/ # Gestión de Actividades, Subactividades, Ejecución/Evidencias y Supervisión/Dictamen
    ├── poas/        # Ciclo de vida de POAs y supervisión de centros
    ├── dashboard/   # KPIs de Contralor, Jefatura y Rezago
    ├── centros/     # Consulta de POA por centro y año
    ├── catalogo/    # Banco de actividades/subactividades y centros
    ├── auditores/   # Listado de auditores asignables
    └── garbage-collector/ # CronJob (@nestjs/schedule) que purga evidencias huérfanas en PENDIENTE
```

### Patrones Estructurales Obligatorios
1. **Separación CQRS ligera (Commands vs. Queries):**
   - **Escrituras (Commands):** Reconstruyen el agregado desde `I*Repository` dentro de `IUnitOfWork.ejecutarTransaccion(tx)`, ejecutan las invariantes en la entidad de dominio y persisten atómicamente.
   - **Lecturas (Queries):** Consultan directamente a través de `I*QueryRepository` con `select` minimalista de Prisma y proyectan resultados mediante `*ResponseMapper` para evitar sobrecargar memoria.
2. **Inyección de Contexto de Seguridad en el Dominio:** Cuando una entidad opera como Agregado Raíz (`ActividadEntity.inyectarContextoDeSeguridad()`, `SubactividadEntity.inyectarContextoEjecucion()`), el repositorio hidrata los metadatos de jurisdicción (`poaEstado`, `idUsuarioContralor`, `idUsuarioJefa`, `auditoresUsuariosIds`, `centroClave`, `anioFiscal`, `ultimaVersionEntrega`). Si se invoca una regla sin hidratar ese contexto, la entidad falla rápido (*fail-fast*).
3. **Segregación de Servicios y Controladores por Sub-flujo:** Para evitar clases monolíticas (>25 KB), los flujos diferenciados dentro de un mismo módulo se separan en controladores, servicios y repositorios especializados (ej. `SubactividadesEjecucionController` para carga/historial vs. `SubactividadesSupervisionController` para revisión/dictamen de Jefatura).

---

## 4. Modelo de Seguridad, Autorización y Aislamiento (Multi-Tenant / Multi-Jefa)

La autorización opera en **tres capas defensivas**:

1. **Capa HTTP — Autenticación (`JwtAuthGuard`):** Valida el token Bearer e inyecta `SesionUsuario` (incluyendo `usuario_id`, `rol` y el objeto `actor` construido por `ActorFactory`).
2. **Capa HTTP — Permisos (`PermisosGuard` + `@RequirePermissions`):** Verifica que el `Actor` posea al menos uno de los permisos requeridos (evaluación `OR` basada en `PERMISOS_POR_DEFECTO`).
3. **Capa de Dominio / Consulta — Protección IDOR (Row-Level Security lógico):**
   - `CONTRALOR`: solo accede si `poa.contralor.usuario_id === usuarioActual.usuario_id`.
   - `AUDITOR`: solo accede si está asignado en `actividad.auditores`.
   - `JEFA`: solo accede si `poa.contralor.jefa.usuario_id === usuarioActual.usuario_id` *(en Sprint 4 migrará a relación directa `CentroUniversitario.jefa_id` + helper centralizado `ScopeSeguridadPrisma`)*.

---

## 5. Manejo Centralizado de Excepciones

Los casos de uso lanzan exclusivamente excepciones del dominio (`src/domain/excepciones/`); `DominioExceptionFilter` traduce cada excepción a respuestas HTTP estandarizadas (`HttpErrorDto`):

| Excepción / `CodigoDeViolacion` | HTTP Status | Uso |
| :--- | :---: | :--- |
| `RecursoNoEncontradoException` | `404 Not Found` | UUID inexistente o sin relación válida (`subActividadId`, `versionId`, `archivoId`). |
| `ValidacionIntegridadException` | `400 Bad Request` | Múltiples errores de validación agrupados (ej. presentar POA incompleto). |
| `ReglaNegocioException` (`ROL_INVALIDO`, `ACCESO_DENEGADO`) | `403 Forbidden` | Rol sin permiso o violación de jurisdicción/centro (IDOR). |
| `ReglaNegocioException` (`CONFLICTO_CONCURRENCIA`, `CONFIRMACION_SALVEDADES_REQUERIDA`) | `409 Conflict` | Doble dictamen concurrente o intento de concluir con hallazgos abiertos sin confirmación explícita (`detalles` opcional). |
| `ReglaNegocioException` (resto de códigos) | `400 Bad Request` | Transición de estado inválida, archivo inválido/no subido, datos insuficientes. |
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
   - `POST .../enviar-revision`: consolida las evidencias `BORRADOR` en una `EntregaSubActividad` inmutable cambiando su estado a `ENVIADO`.
   - **Garbage Collector (`@nestjs/schedule`):** purga periódicamente archivos abandonados en `PENDIENTE` tanto en S3 como en PostgreSQL.
3. **Descarga vs. Previsualización `inline`:**
   - `?modo=attachment` (default): firma `ResponseContentDisposition: attachment; filename="..."`.
   - `?modo=inline`: firma `ResponseContentDisposition: inline; filename="..."` + `ResponseContentType: <tipo_mime>` para renderizar PDFs directamente en el navegador.
4. **Reserva de prefijo para Oficios (iteración futura):** Los oficios de arranque de auditorías usarán el prefijo `/<centro>/<anio>/<subActividadId>/oficios/<archivoId>-<nombre>` sobre el mismo `IStoragePort`.
