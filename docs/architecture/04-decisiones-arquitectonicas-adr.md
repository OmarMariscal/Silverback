# 04 — Registro de Decisiones Arquitectónicas (ADRs)

Este documento registra las decisiones técnicas clave tomadas en **Silverback (SIMA)**, su contexto y las consecuencias aceptadas. Antes de proponer un refactor que contradiga alguna de estas decisiones, el equipo o agente debe revisar el porqué de su existencia.

---

## ADR-001: Clean Architecture, DDD y Arquitectura Hexagonal en Backend
- **Estado:** Aceptado e implementado.
- **Contexto:** La lógica de Contraloría contiene máquinas de estado estrictas (POA, Subactividades, Observaciones, Invitaciones, Personal), reglas de autorización multi-rol e invariantes de auditoría que no deben acoplarse al ORM ni a controladores HTTP.
- **Decisión:** Separar `src/domain/` (entidades ricas, enums, servicios de dominio e interfaces de repositorio sin dependencias externas), `src/modules/*/application/` (casos de uso) y `src/modules/*/infrastructure/` (NestJS HTTP, Prisma, mappers), con CQRS ligero (repositorios de escritura vs. repositorios de lectura).
- **Consecuencias:** Mayor cantidad de archivos y mappers iniciales, compensada por testabilidad instantánea del dominio (sin base de datos), bajo acoplamiento y facilidad para paralelizar trabajo entre desarrolladores.

---

## ADR-002: SeaweedFS como Almacenamiento S3 Local + Doble Cliente Firmador
- **Estado:** Aceptado e implementado (Sprint 2).
- **Contexto:** MinIO presentó restricciones de descarga de imágenes en Docker Hub/Quay y subir archivos de hasta 50 MB pasando por NestJS saturaría la memoria del servidor. Además, en Docker la red interna (`s3_storage:8333`) difiere del host visible por el navegador (`localhost:9000`), lo que invalida firmas criptográficas SigV4 si se usa un único cliente.
- **Decisión:** Adoptar **SeaweedFS** con el SDK oficial `@aws-sdk/client-s3` encapsulado tras `IStoragePort` (`S3StorageAdapter`), usando dos instancias de `S3Client` (`internalClient` para operaciones servidor-a-servidor y `publicSignerClient` para URLs pre-firmadas de subida `PUT` y descarga/previsualización `GET`). Deshabilitar checksums CRC32 automáticos (`WHEN_REQUIRED`) y limpiar huérfanos en `PENDIENTE` mediante `GarbageCollectorService`.
- **Consecuencias:** Migración sin fricciones a AWS S3 u otro proveedor S3 en producción cambiando únicamente variables de entorno (`S3_ENDPOINT`, `S3_PUBLIC_ENDPOINT`, credenciales). Requiere configurar CORS en el bucket y exponer el endpoint público bajo HTTPS en la VM.

---

## ADR-003: Patrón de Snapshot Inmutable por Entrega para Evidencias y Observaciones
- **Estado:** Aceptado e implementado (refinado en Sprint 3 y Sprint 4).
- **Contexto:** El negocio exige trazabilidad legal inmutable por cada versión enviada (`V1`, `V2`, `V3`...), pero a la vez requiere que las observaciones/recomendaciones sean **acumulativas**, conserven su número correlativo (`#1`, `#2`...), permitan actualizar su comentario de seguimiento en nuevas versiones e incluso puedan reabrirse por regresión.
- **Decisión:** Cada `EntregaSubActividad` almacena su propio conjunto inmutable de filas `Observacion` (con `numero_secuencia`, `version_origen`, `version_solventada`, `descripcion`, `estado_solvencia`) junto con `enviado_por_usuario_id`, `comentario_dictamen`, `autorizada_con_pendientes` y `dictaminado_por_usuario_id`. Nunca se modifican filas de entregas pasadas; al dictaminar una nueva versión se inserta un nuevo snapshot completo de hallazgos arrastrados + nuevos.
- **Consecuencias:** Ligera duplicación controlada de filas de texto en PostgreSQL (insignificante frente al volumen institucional), a cambio de consultas históricas directas (`O(1)` por `entrega_id`), cero corrupción de versiones pasadas, autoría preservada tras rotaciones/bajas y soporte trivial para reaperturas por regresión.

---

## ADR-004: Cierre con Salvedades Protegido por Confirmación Explícita (`409 Conflict`)
- **Estado:** Aceptado e implementado (Sprint 3).
- **Contexto:** En auditorías reales (ej. cierre de ejercicio fiscal), la Jefatura puede necesitar concluir una subactividad aun con observaciones parcial o no solventadas, pero permitirlo con un solo clic expondría el proceso a despistes y restaría sustento en auditorías externas.
- **Decisión:** El endpoint `POST .../dictamen/autorizar` exige `forzar_autorizacion_con_pendientes: true` y una justificación obligatoria (`comentario_dictamen` >= 15 caracteres) siempre que existan hallazgos abiertos; en caso contrario responde `409 Conflict` (`CONFIRMACION_SALVEDADES_REQUERIDA`) y persiste la bandera `autorizada_con_pendientes = true` en la entrega.
- **Consecuencias:** Protege tanto al usuario (modal llamativo en UI) como a la integridad de la API y los KPIs, dejando respaldo documental auditable del motivo del cierre.

---

## ADR-005: Flujo Contract-First con OpenAPI 3.0 por Sprint + Stoplight Prism
- **Estado:** Aceptado e implementado (Sprint 3 y Sprint 4).
- **Contexto:** En sprints previos, Frontend dependía de datos mock manuales o de que Backend terminara los endpoints para empezar la integración, generando retrabajo y desfases de contrato.
- **Decisión:** Diseñar el contrato delta OpenAPI 3.0.3 en `docs/sprints/<NN-slug>/openapi.yaml` antes de codificar, servirlo localmente en Docker mediante **Stoplight Prism** (perfil `mock`, puerto `4010`, variable `MOCK_OPENAPI_SPEC`), autogenerar tipos TypeScript con `openapi-typescript` y conservar `backend/openapi-spec.json` como especificación canónica viva de toda la API.
- **Consecuencias:** Desbloquea paralelización real de los 4 integrantes desde el Día 1, habilita importación 1-clic en Postman y provee un contexto limpio para Spec-Driven Development con agentes de IA.

---

## ADR-006: Evolución Multi-Jefa en Dos Fases (Contención Operativa → Gobernanza de Centros)
- **Estado:** Completado (Fase 1 en Sprint 3; Fase 2 en Sprint 4).
- **Contexto:** Originalmente `jefa_id` residía en la tabla `Contralor`, pero el objetivo institucional es que múltiples Jefas supervisen subconjuntos aislados de Centros Universitarios soportando rotaciones bienales.
- **Decisión:**
  - **Fase 1 (Sprint 3):** Mantener `jefa_id` en `Contralor`, registrar `dictaminado_por_usuario_id` en cada entrega dictaminada y cerrar la fuga global en `PrismaDashboardQueryRepository`.
  - **Fase 2 (Sprint 4 — Login y Gobernanza):** Migrar `jefa_id` a `CentroUniversitario`, centralizar `ScopeSeguridadPrisma` para todos los módulos (`poas`, `centros`, `catalogo`, `actividades`, `dashboard`, `auditores`, `personal`) y validar con autenticación real Multi-Jefa y pruebas E2E.
- **Consecuencias:** Transición controlada sin regresiones, cerrando el acoplamiento histórico de forma definitiva en ADR-010.

---

## ADR-007: Adopción Progresiva de Pruebas Automatizadas (Nivel 1 → Nivel 2 + CI Gates)
- **Estado:** Activo en ambos niveles (Nivel 1 desde Sprint 3; Nivel 2 activado en Sprint 4).
- **Contexto:** El equipo adoptó primero pruebas puras en `src/domain/` para adquirir velocidad antes de introducir suites E2E contra PostgreSQL real.
- **Decisión:** Mantener pruebas unitarias puras en Jest dentro de `src/domain/` y `src/core/guards/` (Nivel 1), y activar desde Sprint 4 pruebas E2E con `supertest.agent()` + PostgreSQL 15 + `InMemoryMailSpy` (Nivel 2) como *Quality Gates* bloqueantes en `.github/workflows/ci.yml`.
- **Consecuencias:** Feedback en milisegundos para reglas de dominio y validación real de cookies `HttpOnly`, rotación de tokens, transacciones y aislamiento IDOR antes de cada merge.

---

## ADR-008: Cookies `HttpOnly`, Rotación de Refresh Tokens y Validación en Vivo en `JwtAuthGuard`
- **Estado:** Aceptado (Sprint 4).
- **Contexto:** Guardar JWTs en `localStorage` expone la sesión a XSS, y confiar en un Access Token de 15 min sin consultar BD permitiría que un Contralor inhabilitado o trasladado de plantel siga accediendo a su centro anterior hasta expirar el token.
- **Decisión:** Emitir `sb_access_token` (15 min) y `sb_refresh_token` (opaco, SHA-256 en `SesionUsuario`, TTL configurable en `.env`) como cookies `HttpOnly` + `SameSite=Lax`, con rotación obligatoria y revocación de `familia_id` ante detección de reuso. Proteger mutaciones con CORS estricto (`credentials: true`) + `X-Requested-With: Silverback`. `JwtAuthGuard` ejecuta una consulta indexada en BD para validar `estado`, `token_version` y `centro_id` vigente en tiempo real.
- **Consecuencias:** Cierre instantáneo de acceso ante traslados o bajas, compatibilidad nativa con `middleware.ts` de Next.js y protección XSS/CSRF. Requiere desplegar Frontend y Backend como *first-party* detrás del mismo reverse proxy en la VM.

---

## ADR-009: Registro Privado por Invitación, Recuperación Autoservicio y Tokens Secretos por `POST`
- **Estado:** Aceptado (Sprint 4).
- **Contexto:** Enviar contraseñas temporales por correo deja credenciales en texto plano en bandejas de entrada y rompe el no repudio legal de las auditorías. Además, pasar tokens en el *path* de endpoints HTTP (`GET /.../token`) los expone en logs de Nginx/proxies (CWE-598).
- **Decisión:** Registro 100 % privado por invitación (72 h) y recuperación autoservicio (30 min, respuesta `200` genérica anti-enumeración, con respaldo de envío asistido desde Jefatura). El usuario define siempre su propia contraseña. Todos los endpoints de validación y consumo reciben `{ token }` vía `POST` JSON con `Cache-Control: no-store`; el Frontend limpia `?token=` con `window.history.replaceState` y usa `Referrer-Policy: no-referrer`.
- **Consecuencias:** Cero contraseñas enviadas por correo, cero tokens en logs de acceso HTTP y auditoría clara de quién invitó o asistió la recuperación.

---

## ADR-010: Gobernanza Centrada en `CentroUniversitario`, Baja Lógica y `ScopeSeguridadPrisma`
- **Estado:** Aceptado (Sprint 4 — completa ADR-006 Fase 2).
- **Contexto:** Las rotaciones bienales de Contralores y las bajas de personal rompían la visibilidad cuando la tenencia dependía de `Poa.contralor_id`, `Contralor.jefa_id` y `Auditor.contralor_id`.
- **Decisión:** Mover `jefa_id` a `CentroUniversitario`, `centro_id` a `Auditor`, establecer `Contralor.centro_id` nullable + `@unique` (máximo 1 titular activo por plantel, soportando intercambio atómico `A ↔ B` en 3 pasos), migrar unicidad de `Poa` a `@@unique([centro_id, anio_fiscal])` con auto-creación `BORRADOR` idempotente, registrar `EntregaSubActividad.enviado_por_usuario_id` + `HistorialAsignacionCentro` + `BitacoraSeguridad`, y centralizar todos los filtros RLS en `ScopeSeguridadPrisma`.
- **Consecuencias:** Continuidad operativa total en rotaciones bienales, cero eliminación destructiva de cuentas y aislamiento Multi-Jefa/Multi-Centro uniforme en todos los módulos.

---

## ADR-011: Runtime Node.js 24 LTS, Puerto de Correo Desacoplado (`IMailPort` + Mailpit) y Bootstrap de Producción
- **Estado:** Aceptado (Sprint 4).
- **Contexto:** `@aws-sdk/client-s3` anunció fin de soporte para Node 20, el entorno local necesita probar correos de invitación/recuperación sin dependencias externas, y el despliegue piloto en VM requiere inicializar `CONTRALOR_GENERAL` sin datos ficticios de desarrollo.
- **Decisión:** Actualizar los 4 `Dockerfile` a `node:24-alpine` (alineado con `.github/workflows/ci.yml`), abstraer el envío de correo tras `IMailPort` (`SmtpMailAdapter` → **Mailpit** en dev / SMTP institucional en prod; `InMemoryMailSpy` en E2E), y separar `prisma/seed.ts` (desarrollo) de `prisma/bootstrap.ts` (idempotente para producción/piloto).
- **Consecuencias:** Pruebas E2E deterministas sin red, cero alertas de deprecación del SDK de AWS y despliegues limpios reproducibles.