# Sprint 03 — Arquitectura de Implementación, Paralelización y Backlog Kanban (`backlog.md`)

**Sprint:** `03-supervision-jefa` (`US_04`–`US_07`)  
**Equipo:** 4 integrantes en paralelo — **BE-1** (Núcleo y Supervisión), **BE-2** (Fixes, Histórico y S3), **FE-BFF** (Contrato, Servicios, Zustand y Hooks), **FE-UI** (Componentes Visuales y Modales).  
**Documentación requerida previa:** `AGENTS.md`, `docs/architecture/01`–`05`, `./spec.md`, `./openapi.yaml` y `./mocks/`.

---

## 1. Mapa de Archivos y Fronteras de Propiedad (Cero Conflictos de Merge)

### Backend (`backend/src/`)
```text
backend/src/
├── domain/
│   ├── codigos/codigo-violado.enum.ts                          # [SETUP-01] +CONFLICTO_CONCURRENCIA, +CONFIRMACION_SALVEDADES_REQUERIDA
│   ├── excepciones/regla-negocio.exception.ts                  # [BE-2] +detalles?: Record<string, unknown>
│   └── actividad/
│       ├── estados-solvencia.enum.ts                           # [SETUP-01 - NUEVO]
│       ├── observacion.entity.ts                               # [BE-1 - NUEVO]
│       ├── entrega-subactividad.entity.ts                      # [BE-1] +comentarioDictamen, +autorizadaConPendientes, +dictaminadoPorUsuarioId
│       ├── subactividad.entity.ts                              # [BE-1] +dictaminarDevolucion(), +dictaminarAprobacion()
│       ├── subactividad-dictamen.spec.ts                       # [BE-1 - NUEVO] Pruebas Nivel 1 (dominio puro)
│       └── evidencia.entity.ts                                 # [BE-2] Fix cálculo getPesoMb()
├── core/
│   ├── filters/dominio-exception.filter.ts                     # [BE-2] Mapeo 409 Conflict + detalles
│   ├── common/dto/response/http-error.dto.ts                   # [BE-2] Alinear con violationCode y detalles
│   └── utils/estados-sub-actividades.traslator.ts              # [BE-1] Traductores EstadoSolvencia
├── storage/
│   └── s3-storage.adapter.ts                                   # [BE-2] Modo inline + ResponseContentType
└── modules/
    ├── dashboard/                                              # [BE-2] Fix aislamiento Multi-Jefa (controller, service, query repo)
    └── actividades/
        ├── actividades.module.ts                               # [BE-1] Registrar nuevo controller/service/repos
        ├── dto/request/dictaminar-*.request.dto.ts             # [BE-1 - NUEVO]
        ├── dto/response/vista-supervision.response.dto.ts      # [BE-1 - NUEVO]
        ├── application/
        │   ├── subactividades-supervision.service.ts           # [BE-1 - NUEVO]
        │   └── subactividades.service.ts                       # [BE-2] Evolución vista-entrega, historial, versión, link-descarga
        └── infrastructure/
            ├── http/
            │   ├── subactividades-supervision.controller.ts    # [BE-1 - NUEVO]
            │   └── subactividades-ejecucion.controller.ts      # [BE-2] Permisos JEFA + ?modo=inline|attachment
            ├── repositories/
            │   ├── prisma-subactividad-supervision.repository.ts       # [BE-1 - NUEVO]
            │   ├── prisma-subactividad-supervision-query.repository.ts # [BE-1 - NUEVO]
            │   └── prisma-subactividad-query.repository.ts             # [BE-2] Conteos reales, fixes folio/titulo/cierre_global
            └── mappers/
                ├── subactividad-supervision-response.mapper.ts         # [BE-1 - NUEVO]
                └── subactividad-response.mapper.ts                     # [BE-2] Fix 'recomendación'/'Rec'
```

### Frontend (`frontend/src/`)
```text
frontend/src/
├── lib/                                                        # [FE-BFF - NUEVO] Utilidades transversales
│   ├── date-formatter.ts                                       # Formato estricto DD/MM/AAAA y GMT-6 (America/Mexico_City)
│   └── terminologia-actividad.ts                               # Diccionario AUDITORIA (Obs) vs REVISION (Rec)
├── types/
│   ├── generated/supervision-jefa.d.ts                         # [FE-BFF - NUEVO] Generado con openapi-typescript
│   ├── subactividades-supervision-api.ts                       # [FE-BFF - NUEVO] Alias limpios desde generated/
│   ├── subactividades-supervision-contratos.ts                 # [FE-BFF - NUEVO] Props puras (camelCase) para FE-UI
│   └── subactividades-api.ts / subactividades-contratos.ts     # [FE-BFF] Evolución retrocompatible Contralor/Histórico
├── services/
│   ├── api.ts                                                  # [FE-BFF] +extraerErrorApi() normalizado (400/403/409)
│   ├── subactividades-supervision.service.ts                   # [FE-BFF - NUEVO]
│   ├── subactividades-supervision.adapter.ts                   # [FE-BFF - NUEVO]
│   └── subactividades.service.ts / subactividades.adapter.ts   # [FE-BFF] Soporte ?modo=inline|attachment y campos nuevos
├── store/
│   ├── subactividades-supervision.store.ts                     # [FE-BFF - NUEVO] Solo estado serializable + acciones (sin computed getters)
│   └── subactividades-entrega.store.ts                         # [FE-BFF] +tipo, +observacionesSolventadas, +ultimaResolucion
├── hooks/
│   └── use-supervision-subactividad.ts                         # [FE-BFF - NUEVO] Conecta store + adapter con useMemo
├── components/
│   ├── supervision/                                            # [FE-UI - NUEVO] Componentes puros del módulo de Jefa
│   │   ├── CabeceraSupervision.tsx
│   │   ├── PanelEvidenciasSupervision.tsx
│   │   ├── PanelDictamenObservaciones.tsx
│   │   ├── AcordeonSolventadas.tsx                             # Reutilizable en Jefa (con reapertura) y Contralor (solo lectura)
│   │   ├── ModalCierreSalvedades.tsx
│   │   └── VistaSoloLecturaSupervision.tsx
│   └── poa/                                                    # [FE-UI] Unificación visual de VistaActual.tsx y VistaHistorial.tsx
└── app/(dashboard)/
    ├── jefa/actividades/[subActividadId]/page.tsx              # [FE-BFF - NUEVO] Página contenedora de Supervisión
    └── contralor/poa/subactividades/[subActividadId]/
        └── (eliminar original.tsx huérfano)                    # [FE-BFF] Higiene
```

### Configuración Stoplight Prism (`docker-compose.yml`)
```yaml
  api_mock:
    image: stoplight/prism:5
    container_name: silverback_api_mock
    ports:
      - "4010:4010"
    command: >
      mock -h 0.0.0.0 -p 4010 --cors /docs/${MOCK_OPENAPI_SPEC:-sprints/03-supervision-jefa/openapi.yaml}
    volumes:
      - ./docs:/docs:ro
    networks:
      - silverback_network
    profiles:
      - mock
```

---

## 2. Plan de Paralelización (4 Tracks Simultáneos)

| Etapa | BE-1 (Núcleo y Supervisión) | BE-2 (Fixes, Histórico y S3) | FE-BFF (Contrato, API y Estado) | FE-UI (Componentes y Pantallas) |
| :--- | :--- | :--- | :--- | :--- |
| **Día 1 AM (30 min)** | Merge de `SETUP-01` a `develop` (Prisma + `docs/sprints/03-supervision-jefa/` + Prism + enums). | Revisa y aprueba `SETUP-01`. | Levanta Prism (`:4010`), corre `openapi-typescript` y publica `subactividades-supervision-contratos.ts`. | Revisa `mocks/*.html` y prepara estructura `components/supervision/`. |
| **Días 1–3 (Paralelo puro)** | `BE-01` (Dominio) → `BE-02` (Tests Nivel 1) → `BE-03` (Endpoints Supervisión). | `BE-05` (`409` + S3 `inline`) + `BE-06` (Histórico + permisos) + `BE-07` (`vista-entrega`) + `BE-08` (Conteos + Dashboard Multi-Jefa). | `FE-BFF-01` (Servicios + `api.ts` + `lib/`) → `FE-BFF-02` (Store + Hook Supervisión) → `FE-BFF-03` (Store Contralor/Histórico + página `jefa/actividades/[id]`). | `FE-UI-01` (Layout/Cabecera/Evidencias) → `FE-UI-02` (Panel Dictamen/Reapertura) + `FE-UI-03` (Modal Salvedades/Solo Lectura) + `FE-UI-04` (Histórico/Contralor). |
| **Día 4 (Integración)** | `BE-04` (`seed.ts` Multi-Jefa + Postman). | Verificación de regresión e IDOR con 2 Jefas. | Cambia `NEXT_PUBLIC_API_URL` de `:4010` a `:3000` y conecta flujo real. | Pulido visual final, validaciones y Demo DoD. |

---

## 3. Tarjetas Kanban del Sprint

### Fase 0 — Bloqueante Compartido (Día 1, primera hora)

#### `SETUP-01` — Base del Sprint: Migración Prisma, Paquete SDD y Stoplight Prism
- **Responsable:** BE-1 *(revisa BE-2)* | **Rama:** `chore/setup-01-base-sprint-03`
- **Objetivo:** Fusionar en `develop` la base compartida para desbloquear simultáneamente a los 4 tracks.
- **Checklist:**
  - Actualizar `backend/prisma/schema.prisma` (`EntregaSubActividad`, `Observacion`, `Usuario.entregas_dictaminadas`) y crear migración no destructiva.
  - Agregar `docs/sprints/03-supervision-jefa/` (`spec.md`, `openapi.yaml`, `backlog.md`, `mocks/`).
  - Agregar servicio `api_mock` (`stoplight/prism:5`) en `docker-compose.yml` con `MOCK_OPENAPI_SPEC`.
  - Agregar `CONFLICTO_CONCURRENCIA` y `CONFIRMACION_SALVEDADES_REQUERIDA` a `CodigoDeViolacion` y crear `src/domain/actividad/estados-solvencia.enum.ts`.
- **Listo cuando:** `npx prisma migrate dev` corre limpio y `docker compose --profile mock up -d api_mock` responde `200` en `http://localhost:4010/api/v1/sub-actividades/3fa85f64-5717-4562-b3fc-2c963f66afa6/vista-supervision`.

---

### Track BE-1 — Núcleo de Dominio, Supervisión de Jefatura y Pruebas Nivel 1

#### `BE-01` — Entidades y Reglas Puras de Dictamen en Dominio (`US_05`, `US_06`)
- **Responsable:** BE-1 | **Depende de:** `SETUP-01` | **Rama:** `feature/be-01-dominio-dictamen`
- **Objetivo:** Encapsular todas las invariantes de dictamen acumulativo en `src/domain/actividad/` (TypeScript puro).
- **Checklist:**
  - Crear `ObservacionEntity` (`id`, `entregaId`, `numeroSecuencia`, `descripcion`, `estadoSolvencia`, `versionOrigen`, `versionSolventada`).
  - Extender `EntregaSubActividadEntity` con `comentarioDictamen`, `autorizadaConPendientes`, `dictaminadoPorUsuarioId` y métodos de transición.
  - Implementar `dictaminarDevolucion()` y `dictaminarAprobacion()` en `SubactividadEntity`: validar permiso `GESTIONAR_SUPERVISION_SUBACTIVIDADES`, jurisdicción `idUsuarioJefaAsignada`, POA `AUTORIZADO`, estado `EN_REVISION`, `entrega_id` (`CONFLICTO_CONCURRENCIA`), arrastre íntegro sin omisiones, reapertura por regresión (`versionSolventada = null`), numeración `max + 1`, devolución con >= 1 abierta y salvaguarda `CONFIRMACION_SALVEDADES_REQUERIDA` (justificación >= 15 chars si `forzar = true`).
  - Agregar traductores de `EstadoSolvencia` en `estados-sub-actividades.traslator.ts` y dejar de escribir en `mensaje_observacion`.
- **Listo cuando:** Compila `tsc` sin errores, cero imports de NestJS/Prisma en `src/domain/`.

#### `BE-02` — Pruebas Unitarias Nivel 1 del Dictamen (`US_05`, `US_06`)
- **Responsable:** BE-1 | **Depende de:** `BE-01` | **Rama:** `test/be-02-pruebas-dominio-dictamen`
- **Objetivo:** Cubrir con Jest puro los 8 escenarios críticos de la Sección 4 sin base de datos ni mocks de NestJS.
- **Checklist:**
  - Crear `backend/src/domain/actividad/subactividad-dictamen.spec.ts` cubriendo los 8 casos obligatorios (devolución V3, reapertura por regresión, devolución vacía, omisión de arrastrada, autorización limpia, bloqueo `409` salvedades, salvedades válidas vs. justificación corta, `409` concurrencia y `403` otra Jefa).
- **Listo cuando:** `npm --prefix backend test -- subactividad-dictamen` pasa al 100 % en < 2 s.

#### `BE-03` — Endpoints del Módulo de Supervisión de Jefatura (`US_04`, `US_05`, `US_06`)
- **Responsable:** BE-1 | **Depende de:** `BE-01` | **Rama:** `feature/be-03-endpoints-supervision-jefa`
- **Objetivo:** Implementar lectura y dictamen de la Jefa respetando exactamente `./openapi.yaml`.
- **Checklist:**
  - Crear `SubactividadesSupervisionController` (`@Controller('sub-actividades')`, `@HttpCode(HttpStatus.OK)` en ambos `POST`), `SubactividadesSupervisionService`, `PrismaSubactividadSupervisionRepository`, `PrismaSubactividadSupervisionQueryRepository`, `SubactividadSupervisionResponseMapper` y DTOs con `class-validator` + `@ApiProperty` (anotando `type: String, nullable: true` en strings nullables).
  - `GET /sub-actividades/:subActividadId/vista-supervision`: `permite_dictamen` sin bloqueo por cambio de año, precarga acumulativa de observaciones y `siguiente_numero_secuencia`.
  - `POST .../dictamen/devolver` y `POST .../dictamen/autorizar`: persistencia atómica vía `UnitOfWork`, snapshot inmutable de observaciones y recálculo atómico de `Actividad.porcentaje_global` al concluir.
  - Registrar controller y providers en `ActividadesModule`.
- **Listo cuando:** Los 3 endpoints cumplen al 100 % `./openapi.yaml`, pasan validación Swagger y regeneran `backend/openapi-spec.json`.

#### `BE-04` — Actualización de `seed.ts` Multi-Jefa y Entorno Postman (`US_04`–`US_07`)
- **Responsable:** BE-1 | **Depende de:** `BE-03` | **Rama:** `chore/be-04-seed-multijefa`
- **Objetivo:** Sembrar escenarios reproducibles Multi-Jefa para pruebas de todo el equipo.
- **Checklist:**
  - Sembrar en `backend/prisma/seed.ts` **2 Jefas** con centros distintos (`JEFA_1` y `JEFA_2`) y las 4 subactividades representativas definidas en `spec.md` §1.
  - Documentar tokens/credenciales dev en Postman/Thunder Client para alternar rápidamente entre `CONTRALOR`, `JEFA_1` y `JEFA_2`.
- **Listo cuando:** `npx prisma migrate reset` siembra limpio y permite ejecutar de punta a punta el flujo y los `403` entre Jefas.

---

### Track BE-2 — Fixes Transversales, Histórico Inmutable, S3 y Multi-Jefa

#### `BE-05` — Soporte `409 Conflict` y Previsualización `inline` en SeaweedFS/S3 (`US_04`, `US_06`)
- **Responsable:** BE-2 | **Depende de:** `SETUP-01` | **Rama:** `feature/be-05-409-y-s3-inline`
- **Objetivo:** Habilitar errores `409` estructurados y previsualización directa de PDFs desde S3.
- **Checklist:**
  - Agregar `detalles?: Record<string, unknown>` en `ReglaNegocioException`, mapear `CONFLICTO_CONCURRENCIA` y `CONFIRMACION_SALVEDADES_REQUERIDA` a `HttpStatus.CONFLICT` (`409`) en `DominioExceptionFilter` y alinear `HttpErrorDto`.
  - Extender `GenerarPreFirmaDescargaParams` con `tipoMime?: string`; en `S3StorageAdapter.generarUrlPreFirmadaDescarga()`, cuando `forzarDescarga === false`, firmar `ResponseContentDisposition: inline; filename="..."` y `ResponseContentType: tipoMime`.
  - Soportar `?modo=attachment|inline` (default `attachment`) en `GET .../link-descarga`, devolviendo `{ url_descarga_efimera, modo, expira_en_segundos }`.
- **Listo cuando:** Un PDF abierto con `?modo=inline` se visualiza dentro del navegador y `409` serializa `violationCode` + `detalles`.

#### `BE-06` — Permisos de Jefatura y Enriquecimiento del Histórico Inmutable (`US_04`, `US_07`)
- **Responsable:** BE-2 | **Depende de:** `SETUP-01` | **Rama:** `fix/be-06-permisos-e-historico`
- **Objetivo:** Permitir el acceso de la Jefa a historial/descargas y exponer solvencia y autoría en versiones históricas.
- **Checklist:**
  - Agregar `Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES` en `@RequirePermissions(...)` de `GET /historial`, `GET /versiones/:versionId` y `GET .../link-descarga` en `SubactividadesEjecucionController`.
  - En `obtenerHistorialVersiones` y `obtenerVersionDetalle`: agregar `tipo`, `actividad_folio`, `actividad_titulo`, `folio`/`titulo_subactividad` reales de la subactividad, `estado_dictamen`, `autorizada_con_pendientes`, `comentario_dictamen`, `dictaminado_por`, `tipo_mime`/`permite_previsualizacion` y en cada observación `correlativo`, `estado_solvencia`, `version_origen` y `version_solventada`.
  - Corregir `@ApiProperty({ type: String, nullable: true })` en `historial-versiones.response.dto.ts`.
- **Listo cuando:** `JEFA_1` y `CONTRALOR` leen versiones históricas enriquecidas con `200 OK` y `JEFA_2` recibe `403`.

#### `BE-07` — Evolución Retrocompatible de `vista-entrega` y Fix de Evidencia (`US_07`)
- **Responsable:** BE-2 | **Depende de:** `SETUP-01` | **Rama:** `fix/be-07-vista-entrega-y-peso`
- **Objetivo:** Alimentar el acordeón verde de solventadas y la vista bloqueada del Contralor sin romper el cliente actual.
- **Checklist:**
  - En `obtenerVistaEntrega` y `SubactividadesService.getVistaEntrega`: devolver `folio`/`titulo` reales de la subactividad, agregar `actividad_id`, `actividad_folio`, `actividad_titulo`, `tipo` y corregir `cierre_global_poa` al `31/12/{anio_fiscal}`.
  - Consultar la última entrega dictaminada (`DEVUELTA_CON_OBSERVACIONES` o `APROBADA`) para poblar `observaciones_activas`, `observaciones_solventadas` y `ultima_resolucion` (`version`, `estado_dictamen`, `comentario_dictamen`, `autorizada_con_pendientes`, `fecha_dictamen`, `dictaminado_por`).
  - Corregir `EvidenciaEntity.getPesoMb()` a `Math.round((this.pesoBytes / (1024 * 1024)) * 100) / 100`.
- **Listo cuando:** El frontend actual del Contralor sigue funcionando sin cambios y la respuesta coincide con `./openapi.yaml`.

#### `BE-08` — Conteos Reales en Tablas + Aislamiento Multi-Jefa en Dashboard (`US_07`)
- **Responsable:** BE-2 | **Depende de:** `SETUP-01` | **Rama:** `fix/be-08-conteos-y-dashboard-multijefa`
- **Objetivo:** Eliminar valores hardcodeados en tablas operativas y cerrar la fuga de datos entre Jefas en el Dashboard.
- **Checklist:**
  - En `PrismaSubActividadQueryRepository`: reemplazar `conteo_observaciones: 4` (`obtenerSupervision`) y `cantidad_observaciones: 3` (`obtenerDirectorio`) por el conteo real de hallazgos abiertos (`NO_SOLVENTADA`/`PARCIALMENTE_SOLVENTADA`) de la última entrega dictaminada; eliminar los dos `orderByPrisma.push({ id: 'asc' })` duplicados.
  - En `SubActividadResponseMapper`: corregir singular `'recomendación'` (antes `'revisión'`) y diferenciar `Obs` vs. `Rec` en `generarEtiquetaEstado()`.
  - En `PrismaDashboardQueryRepository` (+ `dashboard.service.ts` y `dashboard.controller.ts`): filtrar `obtenerKpisJefa` y `obtenerCentrosConRezago` por `poa: { contralor: { jefa: { usuario_id: usuarioActualId } } }`.
- **Listo cuando:** Las tablas muestran conteos y etiquetas reales, y `JEFA_1`/`JEFA_2` ven exclusivamente KPIs y rezago de sus centros.

---

### Track FE-BFF — Tipos OpenAPI, Utilidades, Servicios, Zustand y Páginas

#### `FE-BFF-01` — Tipos OpenAPI, Utilidades Compartidas y Normalizador de Errores (`US_04`–`US_07`)
- **Responsable:** FE-BFF | **Depende de:** `SETUP-01` | **Rama:** `feature/fe-bff-01-contrato-y-servicios`
- **Objetivo:** Establecer la capa Contract-First contra Prism (`:4010`) y las utilidades estándar definidas en `05-arquitectura-frontend.md`.
- **Checklist:**
  - Generar `src/types/generated/supervision-jefa.d.ts` con `npx openapi-typescript ../docs/sprints/03-supervision-jefa/openapi.yaml -o src/types/generated/supervision-jefa.d.ts`.
  - Crear `src/types/subactividades-supervision-api.ts` (alias desde `generated/`) y `src/types/subactividades-supervision-contratos.ts` (props limpias `camelCase` para `FE-UI`).
  - Crear `src/lib/date-formatter.ts` (`DD/MM/AAAA` y `DD/MM/AAAA, HH:mm hrs` en `America/Mexico_City`) y `src/lib/terminologia-actividad.ts` (`AUDITORIA` → Obs / `REVISION` → Rec).
  - Agregar `extraerErrorApi(error)` en `src/services/api.ts` preservando `statusCode`, `message`, `violationCode` y `detalles`.
  - Crear `src/services/subactividades-supervision.service.ts` y actualizar `src/services/subactividades.service.ts` (`?modo=inline|attachment`).
- **Listo cuando:** Todas las llamadas tipadas pasan contra Stoplight Prism (`:4010`) en `200`, `400`, `403` y `409`.

#### `FE-BFF-02` — Store Zustand, Adapter, Hook Conector y Página de Supervisión (`US_04`, `US_05`, `US_06`)
- **Responsable:** FE-BFF | **Depende de:** `FE-BFF-01` | **Rama:** `feature/fe-bff-02-store-y-pagina-supervision`
- **Objetivo:** Orquestar el estado completo de dictamen siguiendo el patrón React 19 + Zustand 5 (sin *computed getters* dentro del store).
- **Checklist:**
  - Crear `src/store/subactividades-supervision.store.ts` (solo estado serializable y acciones: `cargarVista`, `cambiarEstadoArrastrada`, `reabrirObservacion`, `actualizarTexto`, `agregarNueva`, `eliminarNueva`, `setComentarioDictamen`, `enviarDevolucion`, `enviarAutorizacion`, `confirmarAutorizacionConSalvedades`, `reset`).
  - Manejar explícitamente `409` (`CONFIRMACION_SALVEDADES_REQUERIDA` abre modal con conteo; `CONFLICTO_CONCURRENCIA` recarga en solo lectura) y `403` (`ACCESO_DENEGADO`).
  - Crear `src/services/subactividades-supervision.adapter.ts` y `src/hooks/use-supervision-subactividad.ts` (transformación con `useMemo` usando selectores atómicos).
  - Crear la página contenedora `src/app/(dashboard)/jefa/actividades/[subActividadId]/page.tsx` conectando el hook con los componentes de `FE-UI`.
- **Listo cuando:** El flujo completo (carga, edición, reapertura, modal de salvedades y paso a solo lectura) funciona de punta a punta contra Prism y luego contra NestJS.

#### `FE-BFF-03` — Actualización Store Contralor/Histórico, Previsualización e Higiene (`US_07`)
- **Responsable:** FE-BFF | **Depende de:** `FE-BFF-01` | **Rama:** `feature/fe-bff-03-contralor-historico-preview`
- **Objetivo:** Exponer solventadas, última resolución y previsualización `inline` en los flujos compartidos y limpiar archivos huérfanos.
- **Checklist:**
  - Actualizar `subactividades-api.ts`, `subactividades-contratos.ts`, `subactividades.adapter.ts` y `subactividades-entrega.store.ts` con `tipo`, `observacionesSolventadas`, `ultimaResolucion` y campos enriquecidos de `VersionDetalle`.
  - Crear helper compartido `abrirODescargarEvidencia(subActividadId, versionId, archivoId, modo)` para ambos roles (`inline` abre en nueva pestaña sin bloqueo de pop-up; `attachment` descarga).
  - Eliminar archivo huérfano `src/app/(dashboard)/contralor/poa/subactividades/[subActividadId]/original.tsx`.
- **Listo cuando:** Ambos roles previsualizan PDFs, descargan archivos y consumen el histórico enriquecido sin regresiones.

---

### Track FE-UI — Componentes Presentacionales Puros y Unificación Visual

#### `FE-UI-01` — Cabecera Dinámica, Información del Plantel y Panel de Evidencias (`US_04`)
- **Responsable:** FE-UI | **Depende de:** `FE-BFF-01` (contratos de props) | **Rama:** `feature/fe-ui-01-cabecera-y-evidencias`
- **Objetivo:** Construir los componentes base de la pantalla de supervisión fieles a `mocks/01-supervision-activa.html`.
- **Checklist:**
  - Crear en `src/components/supervision/`: `CabeceraSupervision.tsx` (breadcrumb `Actividad / Subactividad`, badge dinámico `Auditoría`/`Revisión`, folio, centro, versión y semáforo) y `PanelEvidenciasSupervision.tsx` (comentario del Contralor, botón *Previsualizar* condicionado a `permitePrevisualizacion` + botón *Descargar*).
  - Reutilizar/adaptar el panel derecho (*Información del Plantel* con Contralor y fechas `DD/MM/AAAA`, + `HistorialTimeline` con badge de salvedades).
  - Utilizar `src/lib/terminologia-actividad.ts` para evitar textos hardcodeados.
- **Listo cuando:** Los componentes son 100 % presentacionales (cero imports de Axios/services) y renderizan `AUDITORIA` y `REVISION` fieles al Mock 1.

#### `FE-UI-02` — Panel Interactivo de Dictamen y Acordeón de Solventadas (`US_05`, `US_06`)
- **Responsable:** FE-UI | **Depende de:** `FE-BFF-01` | **Rama:** `feature/fe-ui-02-panel-dictamen`
- **Objetivo:** Construir la experiencia interactiva de evaluación acumulativa y reapertura por regresión (`mocks/01-supervision-activa.html`).
- **Checklist:**
  - Crear `AcordeonSolventadas.tsx` (soporta prop `permiteReapertura`: `true` en Jefa muestra botón *Reabrir por regresión*; `false` en Contralor renderiza modo consulta).
  - Crear `PanelDictamenObservaciones.tsx`: barra de resumen en vivo, tarjetas arrastradas con selector segmentado de 3 estados (`No Solventada` / `Parcial` / `Solventada`) **sin botón eliminar**, tarjetas nuevas al final con selector de 2 estados y botón eliminar, campo de comentario general, aviso contextual cuando hay pendientes y botones *Devolver* (deshabilitado si hay 0 abiertas) y *Autorizar*.
- **Listo cuando:** Cumple todas las reglas visuales y de interacción del Mock 1 tanto para *Observaciones* como para *Recomendaciones*.

#### `FE-UI-03` — Modal de Cierre con Salvedades y Vista Modo Solo Lectura (`US_04`, `US_06`)
- **Responsable:** FE-UI | **Depende de:** `FE-BFF-01` | **Rama:** `feature/fe-ui-03-modal-salvedades-y-lectura`
- **Objetivo:** Implementar el modal de confirmación obligatoria (`mocks/02-modal-salvedades.html`) y la pantalla bloqueada (`mocks/03-solo-lectura-y-contralor.html` Parte A).
- **Checklist:**
  - Crear `ModalCierreSalvedades.tsx`: cabecera ámbar llamativa, lista scrolleable de hallazgos abiertos, `textarea` de justificación con contador mínimo de 15 caracteres y botón de confirmación deshabilitado hasta cumplir el mínimo.
  - Crear `VistaSoloLecturaSupervision.tsx`: banner dinámico para los 5 estados (`SIN_EMPEZAR`, `SOLICITADO`, `EN_PROGRESO`, `DEVUELTA`, `CONCLUIDA` + badge *Con Salvedades*), tarjeta de justificación de Jefatura y listado inmutable con badges de solvencia, `Origen: V{n}` y `Solventada en V{n}`.
- **Listo cuando:** Todos los estados no dictaminables bloquean edición y el modal impide confirmar sin justificación válida.

#### `FE-UI-04` — Unificación Visual del Histórico Inmutable y Acordeón del Contralor (`US_07`)
- **Responsable:** FE-UI | **Depende de:** `FE-UI-02` (`AcordeonSolventadas.tsx`) | **Rama:** `feature/fe-ui-04-unificacion-contralor-historico`
- **Objetivo:** Llevar el histórico y la vista bloqueada del Contralor al mismo estándar visual de trazabilidad (`mocks/03-solo-lectura-y-contralor.html` Parte B).
- **Checklist:**
  - Actualizar `src/components/poa/VistaHistorial.tsx` (compartido por Contralor y Jefa) para mostrar en cada observación su badge de `estadoSolvencia`, `Origen: V{n}`, `Solventada en V{n}`, el `comentarioDictamen`, autor del dictamen, badge *Con Salvedades* y botón *Previsualizar* en PDFs.
  - Actualizar `src/components/poa/VistaActual.tsx` del Contralor para integrar `AcordeonSolventadas` (con `permiteReapertura={false}`), etiquetas dinámicas por `tipo` y el bloque de resolución final cuando esté `CONCLUIDA` o `EN_REVISION`.
- **Listo cuando:** Contralor y Jefa visualizan el histórico y estados bloqueados con badges de solvencia y fechas `DD/MM/AAAA`.

---

## 4. Guía de Pruebas Unitarias Nivel 1 (`subactividad-dictamen.spec.ts`)

| # | Caso de prueba obligatorio | Entrada clave | Resultado esperado (`expect`) |
| :---: | :--- | :--- | :--- |
| 1 | **Devolución exitosa V3 (arrastradas + nueva)** | 3 arrastradas + 1 nueva `NO_SOLVENTADA` | Estado `DEVUELTA`, 4 observaciones en snapshot, `#1` conserva `versionSolventada = 2`, `#4` nace con `versionOrigen = 3`. |
| 2 | **Reapertura por regresión** | Obs `#1` (`SOLVENTADA` en V2) cambiada a `NO_SOLVENTADA` en V3 | Snapshot de V3 deja `versionSolventada = null` sin mutar la entidad original de V2. |
| 3 | **Rechazo por devolución sin hallazgos abiertos** | Todas en `SOLVENTADA` y `nuevas = []` | Lanza `ReglaNegocioException` con `DATOS_INSUFICIENTES`. |
| 4 | **Rechazo por omisión de arrastrada** | V2 tenía `#1` y `#2`; payload solo envía `#1` | Lanza `ReglaNegocioException` con `DATOS_INSUFICIENTES`. |
| 5 | **Autorización limpia (Happy Path)** | Todas marcadas `SOLVENTADA` | Estado `CONCLUIDA`, entrega `APROBADA`, `autorizadaConPendientes = false`. |
| 6 | **Bloqueo `409` al autorizar con pendientes sin confirmar** | 1 `PARCIALMENTE_SOLVENTADA` y `forzar = false` | Lanza `ReglaNegocioException` con `CONFIRMACION_SALVEDADES_REQUERIDA` y `detalles.pendientes_totales === 1`. |
| 7 | **Autorización con salvedades (corta vs. válida)** | `forzar = true` con comentario de 5 chars vs. 30 chars | Lanza `DATOS_INSUFICIENTES` si `< 15` chars; concluye con `autorizadaConPendientes = true` si `>= 15` chars. |
| 8 | **Concurrencia (`409`) y Multi-Jefa (`403`)** | `entrega_id` distinto al activo / actor de `JEFA_2` | Lanza `CONFLICTO_CONCURRENCIA` y `ACCESO_DENEGADO` respectivamente. |

---

## 5. Prompt Rápido para Delegar una Tarjeta a un Agente de IA (SDD)

```text
Lee `AGENTS.md`, `docs/architecture/01-dominio-y-lenguaje-ubicuo.md`,
`docs/architecture/02-arquitectura-del-sistema.md` (o `05-arquitectura-frontend.md` si es Frontend)
y toda la carpeta `docs/sprints/03-supervision-jefa/`.

Implementa exclusivamente la tarjeta `<ID-TARJETA>` (ej. BE-03) descrita en `backlog.md`:
- Respeta estrictamente las fronteras de archivos de tu track para no generar conflictos con otros tracks.
- Cumple al 100 % el contrato de `openapi.yaml`, las reglas de `spec.md` y (si aplica) los prototipos de `mocks/`.
- Al terminar, ejecuta lint, build y pruebas del workspace modificado y reporta los resultados.
```

---

## 6. Definition of Done (DoD) del Sprint 03

1. **Contrato sincronizado:** DTOs de NestJS (`backend/openapi-spec.json`) y tipos autogenerados en Frontend coinciden al 100 % con `docs/sprints/03-supervision-jefa/openapi.yaml`.
2. **Compilación y lint en verde:** `npm --prefix backend run lint && npm --prefix backend run build` y `npm --prefix frontend run lint && npm --prefix frontend run build` sin errores ni usos nuevos de `any`.
3. **Pruebas Nivel 1 aprobadas:** `npm --prefix backend test` pasa al 100 % incluyendo los 8 casos de `subactividad-dictamen.spec.ts`.
4. **Aislamiento Multi-Jefa verificado:** `JEFA_1` accede y dictamina sus centros; `JEFA_2` recibe `403` en endpoints de detalle/descarga/dictamen y ve KPIs/rezago estrictamente aislados en su Dashboard.
5. **Inmutabilidad comprobada:** Emitir dictamen en V3 no modifica ningún registro ni fecha de V1 o V2 en PostgreSQL.
6. **Demo punta a punta en Docker:** Contralor envía V1 → Jefa previsualiza PDF (`?modo=inline`) y devuelve con 2 observaciones → Contralor ve abiertas + acordeón verde y envía V2 → Jefa solventa `#1`, deja `#2` parcial y concluye con Salvedades (modal + justificación >= 15 chars) → ambos roles inspeccionan V1 y V2 inmutables y `Actividad.porcentaje_global` refleja el avance actualizado.
