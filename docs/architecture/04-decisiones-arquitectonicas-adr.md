# 04 — Registro de Decisiones Arquitectónicas (ADRs)

Este documento registra las decisiones técnicas clave tomadas en **Silverback**, su contexto y las consecuencias aceptadas. Antes de proponer un refactor que contradiga alguna de estas decisiones, el equipo o agente debe revisar el porqué de su existencia.

---

## ADR-001: Clean Architecture, DDD y Arquitectura Hexagonal en Backend
- **Estado:** Aceptado e implementado.
- **Contexto:** La lógica de Contraloría contiene máquinas de estado estrictas (POA, Subactividades, Observaciones), reglas de autorización multi-rol e invariantes de auditoría que no deben acoplarse al ORM ni a controladores HTTP.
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
- **Estado:** Aceptado (refinado en Sprint 3).
- **Contexto:** El negocio exige trazabilidad legal inmutable por cada versión enviada (`V1`, `V2`, `V3`...), pero a la vez requiere que las observaciones/recomendaciones sean **acumulativas**, conserven su número correlativo (`#1`, `#2`...), permitan actualizar su comentario de seguimiento en nuevas versiones e incluso puedan reabrirse por regresión.
- **Decisión:** Cada `EntregaSubActividad` almacena su propio conjunto inmutable de filas `Observacion` (con `numero_secuencia`, `version_origen`, `version_solventada`, `descripcion`, `estado_solvencia`) junto con `comentario_dictamen`, `autorizada_con_pendientes` y `dictaminado_por_usuario_id`. Nunca se modifican filas de entregas pasadas; al dictaminar una nueva versión se inserta un nuevo snapshot completo de hallazgos arrastrados + nuevos.
- **Consecuencias:** Ligera duplicación controlada de filas de texto en PostgreSQL (insignificante frente al volumen institucional), a cambio de consultas históricas directas (`O(1)` por `entrega_id`), cero corrupción de versiones pasadas y soporte trivial para reaperturas por regresión.

---

## ADR-004: Cierre con Salvedades Protegido por Confirmación Explícita (`409 Conflict`)
- **Estado:** Aceptado (Sprint 3).
- **Contexto:** En auditorías reales (ej. cierre de ejercicio fiscal), la Jefatura puede necesitar concluir una subactividad aun con observaciones parcial o no solventadas, pero permitirlo con un solo clic expondría el proceso a despistes y restaría sustento en auditorías externas.
- **Decisión:** El endpoint `POST .../dictamen/autorizar` exige `forzar_autorizacion_con_pendientes: true` y una justificación obligatoria (`comentario_dictamen` >= 15 caracteres) siempre que existan hallazgos abiertos; en caso contrario responde `409 Conflict` (`CONFIRMACION_SALVEDADES_REQUERIDA`) y persiste la bandera `autorizada_con_pendientes = true` en la entrega.
- **Consecuencias:** Protege tanto al usuario (modal llamativo en UI) como a la integridad de la API y los KPIs, dejando respaldo documental auditable del motivo del cierre.

---

## ADR-005: Flujo Contract-First con OpenAPI 3.0 por Sprint + Stoplight Prism
- **Estado:** Aceptado (Sprint 3).
- **Contexto:** En sprints previos, Frontend dependía de datos mock manuales o de que Backend terminara los endpoints para empezar la integración, generando retrabajo y desfases de contrato.
- **Decisión:** Diseñar el contrato delta OpenAPI 3.0.3 en `docs/sprints/<NN-slug>/openapi.yaml` antes de codificar, servirlo localmente en Docker mediante **Stoplight Prism** (perfil `mock`, puerto `4010`, variable `MOCK_OPENAPI_SPEC`), autogenerar tipos TypeScript con `openapi-typescript` y conservar `backend/openapi-spec.json` como especificación canónica viva de toda la API.
- **Consecuencias:** Desbloquea paralelización real de los 4 integrantes desde el Día 1, habilita importación 1-clic en Postman y provee un contexto limpio para Spec-Driven Development con agentes de IA.

---

## ADR-006: Evolución Multi-Jefa en Dos Fases (Contención Operativa → Gobernanza de Centros)
- **Estado:** Aceptado (Sprint 3 y Sprint 4).
- **Contexto:** Actualmente `jefa_id` reside en la tabla `Contralor`, pero el objetivo institucional es que múltiples Jefas supervisen subconjuntos aislados de Centros Universitarios. Migrar la llave foránea hacia `CentroUniversitario` durante el Sprint 3 afectaría todos los módulos previos y `seed.ts` (~59 KB), elevando el riesgo de regresión.
- **Decisión:**
  - **Fase 1 (Sprint 3):** Mantener `jefa_id` en `Contralor`, registrar `dictaminado_por_usuario_id` en cada entrega dictaminada, validar jurisdicción en todo el módulo nuevo y cerrar la fuga global detectada en `PrismaDashboardQueryRepository` (`obtenerKpisJefa` y `obtenerCentrosConRezago`).
  - **Fase 2 (Sprint 4 — Login y Gobernanza):** Migrar `jefa_id` a `CentroUniversitario`, centralizar `ScopeSeguridadPrisma` para todos los módulos (`poas`, `centros`, `catalogo`, `actividades`, `dashboard`) y validar con autenticación real Multi-Jefa.
- **Consecuencias:** Cierra hoy la fuga real de datos y protege el historial ante reasignaciones sin poner en riesgo los módulos ya estables.

---

## ADR-007: Adopción Progresiva de Pruebas Automatizadas (Dominio Primero)
- **Estado:** Aceptado (Sprint 3).
- **Contexto:** El equipo aún no tiene experiencia consolidada con suites E2E complejas, pero postergar completamente el testing acumula deuda crítica sobre la máquina de estados del dictamen.
- **Decisión:** Exigir pruebas unitarias puras en Jest dentro de `src/domain/` desde el Sprint 3 (Nivel 1), y estandarizar pruebas E2E con `supertest` + PostgreSQL y *Quality Gates* en CI en el Sprint de Login / Pre-despliegue (Nivel 2).
- **Consecuencias:** Curva de aprendizaje mínima, feedback en milisegundos y protección inmediata de las reglas de negocio más sensibles.
