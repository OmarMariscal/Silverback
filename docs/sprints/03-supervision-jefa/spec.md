# Sprint 03 — Especificación Técnica y Funcional (`spec.md`)

**Proyecto:** Silverback — Sistema Integral de Gestión y Auditoría  
**Sprint:** `03-supervision-jefa` — Supervisión y Dictamen de Subactividades (Módulo de la Jefa), Unificación de Histórico y Fixes Transversales  
**Historias de Usuario:** `US_04`, `US_05`, `US_06`, `US_07` *(continuación de `US_01`–`US_03` del Sprint 02)*  
**Contrato API asociado:** [`./openapi.yaml`](./openapi.yaml)  
**Backlog y Tarjetas Kanban:** [`./backlog.md`](./backlog.md)  
**Prototipos UI aprobados:** [`./mocks/`](./mocks/)

---

## 1. Objetivo y Fronteras del Sprint

**Objetivo:** Cerrar de punta a punta el ciclo operativo de ejecución (*Entrega del Contralor → Revisión y Dictamen de Jefatura → Solventación con Cédulas → Conclusión*), incorporando trazabilidad acumulativa inmutable por versión, cierre con salvedades auditado, aislamiento operativo Multi-Jefa (Fase 1), unificación visual del histórico y pruebas unitarias Nivel 1 en la capa de dominio.

### Incluido en el Sprint (In Scope)
- **Módulo de Supervisión y Dictamen (Rol `JEFA`):** Consulta de subactividad específica (`GET .../vista-supervision`), previsualización `inline` y descarga `attachment` de evidencias, emisión de dictamen de devolución (`POST .../dictamen/devolver`) y autorización limpia o con salvedades (`POST .../dictamen/autorizar`), con semántica dinámica para `AUDITORIA` (*Observaciones* / `Obs`) y `REVISION` (*Recomendaciones* / `Rec`).
- **Aislamiento Multi-Jefa operativo (Fase 1):** Validación estricta de jurisdicción (`idUsuarioJefaAsignada`) en todos los endpoints nuevos y compartidos, registro inmutable de autoría del dictamen (`dictaminado_por_usuario_id`) y corrección de la fuga global en el Dashboard de Jefatura (`obtenerKpisJefa` y `obtenerCentrosConRezago`).
- **Unificación del Histórico y Vista del Contralor:** Enriquecimiento retrocompatible de `GET .../vista-entrega`, `GET .../historial` y `GET .../versiones/:versionId` para exponer estados de solvencia por versión, trazabilidad (`version_origen`, `version_solventada`), comentario de dictamen, bandera de salvedades y bloque desplegable verde de hallazgos solventados en la vista del Contralor.
- **Fixes técnicos y deuda crítica detectada:**
  1. Habilitar `Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES` en `historial`, `versiones/:versionId` y `link-descarga` (elimina `403` a la Jefa).
  2. Soporte de `409 Conflict` + campo `detalles` en `ReglaNegocioException`, `DominioExceptionFilter` y `HttpErrorDto`.
  3. Recálculo atómico de `Actividad.porcentaje_global` dentro de `UnitOfWork` al concluir una subactividad.
  4. Soporte de `?modo=inline|attachment` en `link-descarga` y firma de `ResponseContentType` + `ResponseContentDisposition: inline` en `S3StorageAdapter`.
  5. Sustitución de conteos hardcodeados (`4` y `3`) en `obtenerSupervision` y `obtenerDirectorio` por conteos reales de hallazgos abiertos, eliminación de `orderByPrisma.push({ id: 'asc' })` duplicados y corrección de texto singular (`recomendación` y `Rec`) en `SubActividadResponseMapper`.
  6. Corrección de fórmula de redondeo en `EvidenciaEntity.getPesoMb()`.
  7. Corrección de `folio`/`titulo` reales de la subactividad y `cierre_global_poa` (`31/12/{anio_fiscal}`) en vistas de detalle e histórico.
  8. Corrección de tipos `@ApiProperty({ type: String, nullable: true })` en DTOs para regeneración limpia de `backend/openapi-spec.json`.
- **Pruebas automatizadas (Nivel 1 — Dominio puro):** Suite Jest en `backend/src/domain/actividad/subactividad-dictamen.spec.ts` (8 casos obligatorios) sin dependencias de NestJS ni Prisma.
- **Infraestructura SDD / Contract-First:** Servicio `api_mock` (**Stoplight Prism 5**) en `docker-compose.yml` con `MOCK_OPENAPI_SPEC`, generación de tipos en Frontend (`openapi-typescript`), normalizador central `extraerErrorApi()` en `api.ts`, utilidades compartidas `date-formatter.ts` (`DD/MM/AAAA` + `GMT-6`) y `terminologia-actividad.ts`, y actualización de `prisma/seed.ts` Multi-Jefa.

### Fuera de Alcance (Diferido Explícitamente)

| Iniciativa diferida | Sprint destino | Justificación técnica |
| :--- | :--- | :--- |
| Migración de relación `jefa_id` de `Contralor` hacia `CentroUniversitario` + centralización de `ScopeSeguridadPrisma` en módulos previos (`poas`, `centros`, `catalogo`) | **Sprint 04 — Login y Gobernanza** | Evita refactor transversal de alto riesgo sobre módulos estables y reescritura masiva de `seed.ts`; se validará de punta a punta con autenticación real Multi-Jefa. |
| Pruebas E2E con `supertest` + PostgreSQL en CI, *Quality Gates* y umbrales de cobertura | **Sprint 04 / Pre-Despliegue VM** | Adopción progresiva de testing (ADR-007): dominar primero pruebas puras en `domain/` antes de introducir suites de integración. |
| Flujo de solicitud y carga inmutable de Oficio de inicio para Auditorías (`SIN_EMPEZAR → SOLICITADO → EN_PROGRESO`) | **Iteración dedicada de Oficios** | La pantalla de supervisión ya soporta `SOLICITADO` en modo lectura y se reserva el prefijo S3 `/oficios/`. |

### Decisiones Operativas Clave
1. **`permite_dictamen` sin bloqueo por cambio de año:** Es `true` siempre que `subActividad.estado === EN_REVISION` y `poa.estado === AUTORIZADO`, permitiendo concluir entregas enviadas al cierre de diciembre o actividades con `es_rezago = true`.
2. **Previsualización `inline` vs. Descarga `attachment`:** `?modo=attachment` (default) fuerza descarga; `?modo=inline` firma `ResponseContentDisposition: inline` + `ResponseContentType: <tipo_mime>` para renderizar PDFs en el navegador.
3. **Estándar regional:** Transporte y persistencia en ISO 8601 UTC; visualización estricta en **`DD/MM/AAAA`** y zona horaria **`GMT-6` (`America/Mexico_City`)**.
4. **Escenarios obligatorios en `seed.ts`:** Mínimo **2 Jefas** (`JEFA_1` y `JEFA_2`) con Centros distintos y 4 subactividades representativas:
   - `AUDITORIA` en `EN_REVISION` (V1 limpia).
   - `AUDITORIA` en `EN_REVISION` (V3 con 1 `SOLVENTADA` en V2 + 1 `PARCIALMENTE_SOLVENTADA` + 1 `NO_SOLVENTADA`).
   - `REVISION` en `EN_REVISION` (V1 limpia, para validar etiquetas de *Recomendaciones*).
   - `AUDITORIA` en `CONCLUIDA` con `autorizada_con_pendientes = true` y `comentario_dictamen` registrado.

---

## 2. Actualización del Esquema Prisma (`backend/prisma/schema.prisma`)

Se mantiene la arquitectura de **snapshots inmutables por `EntregaSubActividad`** (ADR-003) y se añaden únicamente columnas `nullable` o con `@default` para garantizar una migración 100 % no destructiva:

```prisma
model Usuario {
  id                    String                @id @default(uuid())
  nombre_completo       String
  correo                String                @unique
  password_encriptada   String
  rol                   RolUsuario

  jefa                  Jefa?
  contralor             Contralor?
  auditor               Auditor?

  // [NUEVO Sprint 03] Trazabilidad inmutable de quién emitió cada dictamen
  entregas_dictaminadas EntregaSubActividad[] @relation("EntregasDictaminadas")
}

model EntregaSubActividad {
  id                         String          @id @default(uuid())
  sub_actividad_id           String
  version                    Int             // Secuencial por subactividad (1, 2, 3...)
  estado_dictamen            EstadoDictamen  @default(EN_REVISION)
  comentarios_entrega        String?         @db.Text
  comentario_dictamen        String?         @db.Text   // [NUEVO] Nota general o justificación de salvedades
  autorizada_con_pendientes  Boolean         @default(false) // [NUEVO] Bandera de cierre con salvedades
  dictaminado_por_usuario_id String?         // [NUEVO] Usuario (Jefa) que emitió el dictamen
  fecha_envio                DateTime        @default(now()) @db.Timestamptz()
  fecha_dictamen             DateTime?       @db.Timestamptz()

  sub_actividad              SubActividad    @relation(fields: [sub_actividad_id], references: [id], onDelete: Cascade)
  dictaminado_por            Usuario?        @relation("EntregasDictaminadas", fields: [dictaminado_por_usuario_id], references: [id])
  evidencias                 Evidencia[]
  observaciones              Observacion[]

  @@unique([sub_actividad_id, version])
  @@index([sub_actividad_id])
  @@index([dictaminado_por_usuario_id])
}

model Observacion {
  id                 String              @id @default(uuid())
  entrega_id         String
  numero_secuencia   Int                 // Correlativo estable en toda la subactividad (#1, #2, #3...)
  descripcion        String              @db.Text // Redacción/seguimiento vigente en el snapshot de esta versión
  estado_solvencia   EstadoSolvencia     @default(NO_SOLVENTADA) // [ACTUALIZADO] Estado operativo inicial
  version_origen     Int                 @default(1) // [NUEVO] Versión donde nació el hallazgo
  version_solventada Int?                // [NUEVO] Versión donde pasó a SOLVENTADA (null si abierta o reabierta)

  entrega            EntregaSubActividad @relation(fields: [entrega_id], references: [id], onDelete: Cascade)

  @@unique([entrega_id, numero_secuencia]) // [NUEVO] Impide secuencias duplicadas dentro de una misma entrega
  @@index([entrega_id])
}
```

### Reglas de Migración y Compatibilidad
- **Enum `EstadoSolvencia`:** Se conserva `PENDIENTE` en PostgreSQL para evitar alteraciones destructivas de tipo enum SQL, pero tanto el dominio como los DTOs de dictamen **solo aceptan** `NO_SOLVENTADA`, `PARCIALMENTE_SOLVENTADA` y `SOLVENTADA`.
- **Deprecación de `SubActividad.mensaje_observacion`:** El dominio deja de escribir sobre este campo; toda resolución se almacena en `EntregaSubActividad.comentario_dictamen` y `Observacion[]`.

---

## 3. Máquina de Estados, Invariantes de Dominio y Matriz de Errores

### 3.1 Transiciones Permitidas

| Acción | Permiso requerido | Precondición `SubActividad` y POA | Precondición `Entrega` actual | Estado final `SubActividad` | Estado final `Entrega` | Efectos transaccionales (`UnitOfWork`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Ver Supervisión** | `GESTIONAR_SUPERVISION_SUBACTIVIDADES` | Cualquier estado + POA `AUTORIZADO` + centro en jurisdicción de la Jefa | Opcional (`null` si nunca se ha enviado) | Sin cambio | Sin cambio | Retorna `permite_dictamen: true` solo si `SubActividad === EN_REVISION` |
| **Devolver Entrega** | `GESTIONAR_SUPERVISION_SUBACTIVIDADES` | `EN_REVISION` + POA `AUTORIZADO` + jurisdicción válida | Última entrega en `EN_REVISION` y `id === entrega_id` | `DEVUELTA` | `DEVUELTA_CON_OBSERVACIONES`, `fecha_dictamen = now()`, `dictaminado_por_usuario_id = actor` | Persiste snapshot inmutable de todas las observaciones (arrastradas + nuevas) |
| **Autorizar (Limpia)** | `GESTIONAR_SUPERVISION_SUBACTIVIDADES` | `EN_REVISION` + POA `AUTORIZADO` + jurisdicción válida | Última entrega en `EN_REVISION`, `id === entrega_id` y **0** hallazgos abiertos | `CONCLUIDA` | `APROBADA`, `autorizada_con_pendientes = false`, `fecha_dictamen = now()`, `dictaminado_por_usuario_id = actor` | Persiste snapshot final + recalcula atómicamente `Actividad.porcentaje_global` |
| **Autorizar (Con Salvedades)** | `GESTIONAR_SUPERVISION_SUBACTIVIDADES` | `EN_REVISION` + POA `AUTORIZADO` + jurisdicción válida | Última entrega en `EN_REVISION`, `id === entrega_id`, `>= 1` hallazgo abierto, `forzar_autorizacion_con_pendientes = true` y `comentario_dictamen.trim().length >= 15` | `CONCLUIDA` | `APROBADA`, `autorizada_con_pendientes = true`, `comentario_dictamen`, `fecha_dictamen = now()`, `dictaminado_por_usuario_id = actor` | Persiste snapshot final con pendientes intactos + recalcula atómicamente `Actividad.porcentaje_global` |

### 3.2 Invariantes de Dominio (Objeto de Pruebas Unitarias Nivel 1)
1. **Inmutabilidad histórica absoluta:** Jamás se ejecuta `UPDATE` ni `DELETE` sobre una `EntregaSubActividad` dictaminada ni sobre sus `Observacion[]`. Cada dictamen crea un nuevo snapshot vinculado a la entrega en curso.
2. **Arrastre íntegro sin borrado ni duplicados:** Si la última entrega dictaminada previa contenía $N$ hallazgos (`numero_secuencia` $1 \dots N$), el nuevo dictamen debe evaluar exactamente las $N$ secuencias completas sin omitir ni duplicar ninguna. Omitir una secuencia arrastrada o enviar una secuencia inexistente lanza `DATOS_INSUFICIENTES`.
3. **Trazabilidad de origen, cierre y reapertura por regresión:**
   - Toda observación arrastrada conserva su `version_origen` original.
   - Si pasa de abierta (`NO_SOLVENTADA` / `PARCIALMENTE_SOLVENTADA`) a `SOLVENTADA`, fija `version_solventada = entregaActual.version`.
   - Si ya era `SOLVENTADA` y se mantiene `SOLVENTADA`, preserva su `version_solventada` original (no se sobrescribe).
   - **Reapertura por regresión:** Si estaba `SOLVENTADA` y la Jefa la cambia a `NO_SOLVENTADA` o `PARCIALMENTE_SOLVENTADA`, fija `version_solventada = null` únicamente en el snapshot de la versión actual (sin mutar la versión previa).
4. **Creación de nuevos hallazgos:** Se numeran secuencialmente desde `maxSecuenciaPrevia + 1`, con `version_origen = entregaActual.version`, `version_solventada = null`, descripción no vacía (mínimo 5 caracteres) y estado inicial restringido a `NO_SOLVENTADA` o `PARCIALMENTE_SOLVENTADA`.
5. **Prohibición de devolución sin hallazgos abiertos:** En `POST .../dictamen/devolver`, debe existir al menos 1 observación en `NO_SOLVENTADA` o `PARCIALMENTE_SOLVENTADA` en el conjunto final.
6. **Semántica por tipo de subactividad:** `AUDITORIA` → *Observación / Observaciones* (`Obs`); `REVISION` → *Recomendación / Recomendaciones* (`Rec`).

### 3.3 Matriz de Códigos de Violación (`CodigoDeViolacion`) y HTTP Status

| `CodigoDeViolacion` | HTTP | Escenario de disparo |
| :--- | :---: | :--- |
| `ACCESO_DENEGADO` | `403` | La Jefa intenta consultar, dictaminar o descargar una subactividad perteneciente a un Contralor/Centro asignado a otra Jefa (IDOR Multi-Jefa). |
| `ROL_INVALIDO` | `403` | Un Contralor o Auditor intenta acceder a endpoints exclusivos de supervisión/dictamen. |
| *(RecursoNoEncontradoException)* | `404` | No existe `subActividadId`, `versionId` o `archivoId`. |
| `DATOS_INSUFICIENTES` | `400` | Devolución sin hallazgos abiertos; omisión/duplicación de secuencia arrastrada; descripción vacía (< 5 chars); nueva observación en `SOLVENTADA`; o `comentario_dictamen` menor a 15 caracteres al forzar cierre con salvedades. |
| `ESTADO_INVALIDO` | `400` | Subactividad fuera de `EN_REVISION` o POA fuera de `AUTORIZADO`. |
| `CONFLICTO_CONCURRENCIA` *(nuevo)* | `409` | El `entrega_id` enviado no coincide con la entrega activa `EN_REVISION` (doble envío o pestañas concurrentes). |
| `CONFIRMACION_SALVEDADES_REQUERIDA` *(nuevo)* | `409` | Intento de `autorizar` existiendo hallazgos abiertos con `forzar_autorizacion_con_pendientes: false` (o ausente). Incluye `detalles: { pendientes_totales, no_solventadas, parcialmente_solventadas }`. |

---

## 4. Historias de Usuario y Criterios de Aceptación (Gherkin)

### `US_04` — Consulta de Supervisión de Subactividad Específica (Rol Jefatura)
> **Como** Jefa Titular, **quiero** consultar el detalle operativo de una subactividad de mi jurisdicción junto con sus evidencias actuales, comentarios del Contralor, hallazgos acumulados e historial **para** revisarla y emitir un dictamen informado.

```gherkin
Característica: Consulta de supervisión de subactividad específica (US_04)
  Como Jefa Titular
  Quiero consultar la entrega actual y el historial de una subactividad asignada
  Para evaluar sus evidencias y determinar si la devuelvo o la autorizo

  Escenario: Carga en modo dictamen para una Auditoría EN_REVISION con observaciones arrastradas
    Dado que la Jefa accede a una subactividad de tipo "AUDITORIA" de un centro de su jurisdicción
    Y la subactividad está en estado "EN_REVISION" en su Versión 3 (incluso si es rezago de un año anterior)
    Y la Versión 2 cerró con 1 observación "SOLVENTADA", 1 "NO_SOLVENTADA" y 1 "PARCIALMENTE_SOLVENTADA"
    Cuando carga GET /api/v1/sub-actividades/{subActividadId}/vista-supervision
    Entonces el backend responde HTTP 200 con permite_dictamen = true y tipo = "AUDITORIA"
    Y devuelve las evidencias de V3 junto con el comentario de entrega del Contralor
    Y la interfaz muestra la observación #1 dentro del desplegable verde "Observaciones Solventadas Anteriormente" con botón de reapertura
    Y precarga las observaciones #2 y #3 en el área activa conservando su número correlativo y sin botón de eliminar

  Escenario: Adaptación semántica para subactividades de tipo REVISION
    Dado que la Jefa accede a una subactividad de tipo "REVISION" en estado "EN_REVISION"
    Cuando la pantalla renderiza el encabezado y el panel de dictamen
    Entonces la cabecera muestra el badge "Revisión"
    Y las etiquetas, tarjetas y acciones utilizan "Recomendación" / "Recomendaciones" ("Rec #1", "+ Añadir Recomendación")

  Esquema del escenario: Modo solo lectura cuando la subactividad no está EN_REVISION
    Dado que la Jefa accede a una subactividad en estado "<estado_db>"
    Cuando carga la vista de supervisión
    Entonces el backend devuelve permite_dictamen = false
    Y la pantalla despliega un banner informativo con el estado "<etiqueta_banner>" en modo solo lectura
    Y oculta los controles de edición y botones de decisión

    Ejemplos:
      | estado_db   | etiqueta_banner                             |
      | SIN_EMPEZAR | Sin Empezar                                 |
      | SOLICITADO  | Oficio Solicitado                           |
      | EN_PROGRESO | En Progreso por el Contralor                |
      | DEVUELTA    | Devuelta al Contralor (En espera de ajuste) |
      | CONCLUIDA   | Subactividad Concluida                      |

  Escenario: Previsualización inline de PDF y protección Multi-Jefa (IDOR)
    Dado que "JEFA_1" visualiza una evidencia PDF de la Versión 3 de su centro asignado
    Cuando solicita el enlace temporal con "?modo=inline"
    Entonces el backend genera una Pre-Signed URL con Content-Disposition "inline" y ResponseContentType "application/pdf"
    Y si "JEFA_2" intenta consultar la vista o descargar esa evidencia el backend responde HTTP 403 (ACCESO_DENEGADO)
```

---

### `US_05` — Dictamen de Devolución con Seguimiento Acumulativo (Rol Jefatura)
> **Como** Jefa Titular, **quiero** calificar las observaciones/recomendaciones previas, editar sus comentarios de seguimiento, reabrir hallazgos en caso de regresión y registrar nuevos **para** devolver la entrega conservando un historial inmutable.

```gherkin
Característica: Emisión de dictamen de devolución con hallazgos acumulativos (US_05)
  Como Jefa Titular
  Quiero evaluar observaciones o recomendaciones arrastradas y añadir nuevas al devolver
  Para dar retroalimentación trazable sin alterar versiones anteriores

  Escenario: Devolución exitosa actualizando arrastradas y añadiendo una nueva observación
    Dado que una subactividad "AUDITORIA" está en "EN_REVISION" (Versión 3) con las observaciones #1 (SOLVENTADA en V2), #2 (NO_SOLVENTADA) y #3 (PARCIALMENTE_SOLVENTADA)
    Cuando la Jefa cambia la #2 a "PARCIALMENTE_SOLVENTADA" actualizando su texto de seguimiento
    Y cambia la #3 a "SOLVENTADA"
    Y añade una observación nueva #4 en estado "NO_SOLVENTADA"
    Y ejecuta POST /api/v1/sub-actividades/{subActividadId}/dictamen/devolver
    Entonces el backend responde HTTP 200 y guarda un snapshot inmutable de las 4 observaciones en la entrega V3
    Y la #1 mantiene version_solventada = 2, la #3 fija version_solventada = 3 y la #4 fija version_origen = 3
    Y registra dictaminado_por_usuario_id con el ID de la Jefa actual y fecha_dictamen actual
    Y las observaciones registradas en V1 y V2 permanecen completamente intactas
    Y la entrega V3 cambia a "DEVUELTA_CON_OBSERVACIONES" y la subactividad a "DEVUELTA"

  Escenario: Reapertura por regresión de una observación solventada previamente
    Dado que la observación #1 quedó "SOLVENTADA" en la Versión 2
    Cuando en la Versión 3 la Jefa hace clic en "Reabrir por regresión", la cambia a "NO_SOLVENTADA" y actualiza su descripción
    Y devuelve la subactividad
    Entonces en el snapshot de V3 la observación #1 figura como "NO_SOLVENTADA" con version_solventada = null
    Y al abrir el histórico inmutable de la Versión 2 la observación #1 sigue apareciendo como "SOLVENTADA"

  Escenario: Rechazo por devolución sin hallazgos abiertos o por omitir una observación arrastrada
    Dado que la subactividad está en "EN_REVISION"
    Cuando el payload de devolución deja todas las observaciones en "SOLVENTADA" o elimina una secuencia arrastrada
    Entonces el backend rechaza la petición con HTTP 400 (DATOS_INSUFICIENTES)
    Y la subactividad permanece en "EN_REVISION"
```

---

### `US_06` — Autorización y Conclusión de Subactividad (Limpia o con Salvedades)
> **Como** Jefa Titular, **quiero** concluir una subactividad ya sea con todos sus hallazgos solventados o mediante autorización explícita con salvedades **para** cerrar el expediente y reflejar el avance real de la actividad.

```gherkin
Característica: Autorización y conclusión de subactividad (US_06)
  Como Jefa Titular
  Quiero autorizar y concluir una subactividad revisada
  Para finalizar su seguimiento y actualizar el avance global de la Actividad

  Escenario: Autorización limpia con recálculo atómico de porcentaje global (Happy Path)
    Dado que una Actividad tiene 2 subactividades (una ya "CONCLUIDA" y la otra en "EN_REVISION" V2)
    Y la Jefa califica todas las observaciones arrastradas como "SOLVENTADA"
    Cuando ejecuta POST /api/v1/sub-actividades/{subActividadId}/dictamen/autorizar
    Entonces el backend responde HTTP 200 y guarda el snapshot final en V2 con version_solventada = 2
    Y marca la entrega V2 como "APROBADA" con autorizada_con_pendientes = false y registra dictaminado_por_usuario_id
    Y cambia la subactividad a "CONCLUIDA"
    Y recalcula atómicamente Actividad.porcentaje_global a 100.0 dentro de la misma transacción

  Escenario: Bloqueo preventivo 409 al intentar autorizar con hallazgos pendientes sin confirmación
    Dado que existe al menos 1 observación en "NO_SOLVENTADA" o "PARCIALMENTE_SOLVENTADA"
    Cuando se invoca POST .../dictamen/autorizar con forzar_autorizacion_con_pendientes = false
    Entonces el backend responde HTTP 409 (CONFIRMACION_SALVEDADES_REQUERIDA) con el conteo de pendientes en detalles
    Y la subactividad permanece en "EN_REVISION"

  Escenario: Autorización con salvedades mediante modal de confirmación y justificación obligatoria
    Dado que la Jefa confirma el modal de "Cierre con Salvedades" redactando una justificación >= 15 caracteres
    Cuando el frontend envía forzar_autorizacion_con_pendientes = true y comentario_dictamen
    Entonces el backend registra la entrega como "APROBADA" con autorizada_con_pendientes = true y guarda comentario_dictamen
    Y cambia la subactividad a "CONCLUIDA" y recalcula Actividad.porcentaje_global
    Y la vista pasa inmediatamente a modo solo lectura con el badge "Con Salvedades"

  Escenario: Protección contra doble dictamen concurrente
    Dado que la entrega V3 ya fue dictaminada en una petición previa
    Cuando llega una segunda solicitud de devolución o autorización referenciando el mismo entrega_id
    Entonces el backend responde HTTP 409 (CONFLICTO_CONCURRENCIA) sin modificar la entrega ni duplicar registros
```

---

### `US_07` — Unificación de Histórico, Vista del Contralor y Aislamiento Multi-Jefa (Fixes Transversales)
> **Como** Contralor o Jefa Titular, **quiero** visualizar el histórico inmutable, la vista actual del Contralor, las tablas operativas y el Dashboard con estados de solvencia reales y estricto aislamiento por jurisdicción **para** operar sobre una única fuente de verdad consistente.

```gherkin
Característica: Trazabilidad unificada y aislamiento Multi-Jefa (US_07)
  Como usuario operativo (Contralor o Jefa)
  Quiero consultar históricos, tablas y KPIs consistentes con los dictámenes reales
  Para evitar discrepancias de información o fugas entre jurisdicciones

  Escenario: Acceso autorizado de la Jefa a endpoints de historial y descarga
    Dado que un usuario autenticado con rol "JEFA" consulta GET /historial, GET /versiones/{versionId} o GET .../link-descarga de su jurisdicción
    Cuando el PermisosGuard evalúa la solicitud
    Entonces el acceso es concedido con Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES sin devolver 403

  Escenario: Visualización enriquecida de versión histórica para ambos roles
    Dado que un Contralor o una Jefa abre una versión histórica dictaminada (ej. V1 o V2)
    Cuando carga GET /api/v1/sub-actividades/{subActividadId}/versiones/{versionId}
    Entonces cada observación/recomendación muestra su número correlativo, texto de esa versión, badge de estado_solvencia, version_origen y version_solventada
    Y la resolución muestra comentario_dictamen, autorizada_con_pendientes y el nombre de quien emitió el dictamen

  Escenario: Vista actual del Contralor con bloque desplegable de solventadas y conteos reales
    Dado que una subactividad tiene 2 observaciones abiertas y 1 solventada en la última entrega dictaminada
    Cuando el Contralor consulta GET /vista-entrega
    Entonces visualiza las 2 observaciones abiertas en el panel principal y la solventada dentro del acordeón verde "Observaciones Solventadas (1)"
    Y las tablas de Directorio y Supervisión muestran el conteo real de hallazgos abiertos (2) con la etiqueta correcta ("Obs" o "Rec")

  Escenario: Aislamiento de métricas en Dashboard Multi-Jefa
    Dado que existen "JEFA_1" (asignada a CUCEI) y "JEFA_2" (asignada a CUVALLES)
    Cuando "JEFA_1" consulta los KPIs y rezago de su Dashboard
    Entonces el backend incluye únicamente las subactividades pertenecientes a los centros asignados a "JEFA_1"
```
