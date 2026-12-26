# 01 — Fundamentos de Negocio, Dominio Operativo y Visión del Producto

**Sistema:** Silverback — Sistema Integral de Gestión y Auditoría (Contraloría Universitaria)  
**Equipo:** MonkeyCode  
**Propósito del documento:** Definir la única fuente de verdad de negocio, el Lenguaje Ubicuo (*Ubiquitous Language*), las reglas operativas de la Contraloría y la hoja de ruta funcional para desarrolladores humanos y agentes de IA.

---

## 1. Contexto del Problema (Por qué existe Silverback)

Antes de Silverback, la red de Contralorías universitarias gestionaba la planeación anual y el seguimiento de auditorías sobre un **Google Drive altamente anidado** (`Año → Centro Universitario → Contralor`), combinado con hojas de cálculo manuales (Excel) y avisos por mensajería.

Este esquema generaba cuatro fallas estructurales:
1. **Fragmentación operativa:** Para conocer el estado real de la red, la Jefatura debía entrar manualmente carpeta por carpeta, centro por centro y archivo por archivo.
2. **Confusión documental:** Al emitirse observaciones, se generaban múltiples copias y particiones de PDFs en la misma carpeta sin certeza de cuál era la versión vigente.
3. **Ceguera sobre vencimientos:** No existían alertas automáticas ni una vista global que mostrara qué auditorías estaban próximas a vencer o ya rezagadas.
4. **Falta de trazabilidad auditable:** Los cambios, observaciones y respuestas podían sobrescribirse o perderse, dificultando auditorías externas o entrega de resultados a instancias como Hacienda.

### Objetivos Estratégicos de Silverback
1. **Centralización visual (Dashboards):** Tableros de control en tiempo real filtrables por Centro Universitario, Contralor, tipo de actividad, estado y semáforo.
2. **Alertas y Semáforos:** Medición determinista del riesgo de vencimiento contra las fechas oficiales del POA.
3. **Trazabilidad inmutable:** Historial versionado e inalterable de cada envío, evidencia, observación/recomendación, comentario y dictamen.
4. **Colaboración concurrente y aislada:** Operación simultánea de múltiples Centros y múltiples Jefaturas con fronteras estrictas de confidencialidad.

---

## 2. Diccionario de Dominio (*Ubiquitous Language*)

Todo código, esquema de base de datos, contrato OpenAPI y texto de interfaz debe emplear estrictamente esta terminología:

### Entidades Organizacionales
| Término | Definición oficial |
| :--- | :--- |
| **Red Universitaria** | Ecosistema institucional que agrupa a los Centros Universitarios supervisados. |
| **Centro Universitario (CU)** | Dependencia administrativa base (ej. `CUCEI`, `CU Valles`, `CUCS`). Es la frontera natural de aislamiento y confidencialidad de los expedientes. |
| **Jurisdicción de Jefatura** | Subconjunto de Centros Universitarios y Contralores asignados a una Jefa específica. Silverback está diseñado para escalar a múltiples Jefas coexistiendo de forma aislada en la misma plataforma. |

### Roles del Sistema
| Rol (`RolUsuario`) | Responsabilidades clave | Frontera de acceso |
| :--- | :--- | :--- |
| **JEFA** (Jefatura Titular) | Supervisa KPIs de su jurisdicción, aprueba o devuelve POAs, evalúa entregas de subactividades, emite observaciones/recomendaciones y concluye expedientes. **No redacta POAs.** | Únicamente los Centros Universitarios / Contralores bajo su jurisdicción asignada. |
| **CONTRALOR** (Titular de Centro) | Construye el POA anual de su Centro, asigna auditores de apoyo, ejecuta auditorías/revisiones, sube evidencias y cédulas, y solventa hallazgos. | Exclusivamente los POAs, actividades y evidencias de su propio Centro Universitario. |
| **AUDITOR** (Auditor de Apoyo) | Apoya operativamente al Contralor en las actividades a las que sea asignado. | Solo lectura/consulta sobre las actividades en las que figura en `ActividadAuditor`. |
| **ADMIN** | Reservado en esquema para futura administración global de cuentas, centros y asignaciones. | Gobernanza del sistema (iteración futura). |

### Entidades Operativas y Documentales
| Término | Definición oficial |
| :--- | :--- |
| **POA (Plan Operativo Anual)** | Documento rector anual que planifica y calendariza las actividades de un Centro Universitario. Al autorizarse se convierte en **Ley Operativa** inmutable. |
| **Modificatorio** *(hoja de ruta)* | Clon versionado de un POA autorizado para registrar ajustes oficiales al plan del año en curso sin destruir la historia legal del POA original. |
| **Banco de Actividades / Subactividades** | Catálogo institucional de plantillas sugeridas (títulos, justificaciones, objetivos, metas, indicadores y tareas) para agilizar el armado del POA. |
| **Actividad** | Proyecto o rubro principal dentro de un POA (ej. Folio `05`), compuesto por una ficha técnica, equipo auditor asignado y un conjunto de subactividades. Su avance (`porcentaje_global`) deriva del porcentaje de subactividades concluidas. |
| **Sub-actividad** | Unidad granular ejecutable y evaluable dentro de una Actividad (ej. Folio `05.1`). Posee tipo (`AUDITORIA` o `REVISION`), fechas planeadas, máquina de estados operativa y entregas versionadas. |
| **Entrega (`EntregaSubActividad`)** | Fotografía inmutable (Versión `1, 2, 3...`) de un envío realizado por el Contralor junto con sus evidencias, su comentario de entrega y el posterior dictamen emitido por la Jefa. |
| **Evidencia / Cédula** | Documentos digitales (PDF, Excel, Word, PowerPoint, ZIP; máx. 50 MB) que respaldan el trabajo ejecutado. En rondas de solventación, los anexos adicionales suelen denominarse **Cédulas**. |
| **Observación / Recomendación** | Hallazgo formal numerado e inmutable emitido por la Jefatura sobre una entrega. Se denomina **Observación** cuando la subactividad es `AUDITORIA` y **Recomendación** cuando es `REVISION`. |
| **Semáforo** | Indicador de riesgo calculado por `SemaforoService` comparando la fecha actual contra la fecha límite (`A_TIEMPO`, `PRECAUCION`, `CRITICO`). |

---

## 3. Flujos Operativos Principales (*Core Workflows*)

### 3.1 Fase de Planeación — Ciclo de Vida del POA
1. **Elaboración (`BORRADOR`):** El Contralor crea las Actividades del año fiscal (manualmente o desde el Banco), asigna Auditores de apoyo y define/sincroniza sus Sub-actividades con fechas estrictamente dentro del año fiscal.
2. **Presentación (`EN_REVISION`):** El sistema valida integridad (campos textuales completos, fechas válidas, al menos una subactividad por actividad) antes de enviar el POA a la Jefa. El Contralor puede cancelar el envío mientras no haya sido dictaminado.
3. **Dictamen de Planeación (`DEVUELTA` o `AUTORIZADO`):**
   - Si la Jefa devuelve el POA con observaciones (`mensaje_resolucion`), el Contralor corrige y vuelve a presentar.
   - Si la Jefa lo autoriza (`AUTORIZADO`), el POA se congela como **Ley Operativa** y habilita la Fase de Ejecución.

### 3.2 Fase de Ejecución — Ciclo de Entregas, Dictamen y Solventación
```text
SIN_EMPEZAR ──(solo Auditorías, futuro)──▶ SOLICITADO ──(oficio autorizado)──▶ EN_PROGRESO
                                                                                   │  ▲
                                                        Contralor envía (V1..Vn)   │  │
                                                                                   ▼  │
                                                                              EN_REVISION
                                                                               │       │
                                            Jefa devuelve con hallazgos ───────┘       │ Jefa autoriza
                                                    ▼                                  ▼ (limpia o con salvedades)
                                                DEVUELTA ──(Contralor reenvía)──▶  CONCLUIDA
```

#### Reglas de Negocio Invariables de la Fase de Ejecución
1. **Inmutabilidad por versión:** Cada `EntregaSubActividad` representa un hito histórico congelado. Ni los archivos enviados, ni los comentarios del Contralor, ni el dictamen de la Jefa, ni las observaciones/recomendaciones de versiones pasadas se modifican o eliminan jamás.
2. **Hallazgos acumulativos con numeración permanente:** Las observaciones/recomendaciones conservan su `numero_secuencia` (`#1, #2, #3...`) a lo largo de toda la vida de la subactividad para que oficios y cédulas siempre referencien el mismo número. No pueden eliminarse una vez emitidas.
3. **Arrastre y evolución de solvencia:** Al recibirse una nueva versión (`V2`, `V3`...), las observaciones de la última versión dictaminada se arrastran automáticamente para su evaluación en la nueva versión. Cada una registra su `version_origen` y su `version_solventada`.
4. **Reapertura por regresión:** Si una observación marcada como `SOLVENTADA` en una versión anterior presenta una regresión en una entrega posterior, la Jefa puede reabrirla (`NO_SOLVENTADA` o `PARCIALMENTE_SOLVENTADA`) en la nueva versión sin alterar el registro histórico previo.
5. **Comentarios de seguimiento:** La redacción de una observación arrastrada puede actualizarse en la nueva versión para dar seguimiento puntual; la versión anterior preserva la redacción original intacta.
6. **Cierre limpio vs. Cierre con Salvedades:**
   - **Cierre limpio:** Todos los hallazgos están en `SOLVENTADA` (o no hubo hallazgos). La subactividad pasa a `CONCLUIDA` con `autorizada_con_pendientes = false`.
   - **Cierre con salvedades:** La Jefatura puede autorizar una subactividad aun con hallazgos `NO_SOLVENTADA` o `PARCIALMENTE_SOLVENTADA` (por ejemplo, cierre de ejercicio fiscal), pero únicamente mediante confirmación explícita (`forzar_autorizacion_con_pendientes = true`) y una justificación institucional obligatoria (`comentario_dictamen` >= 15 caracteres), quedando marcada con `autorizada_con_pendientes = true`.
7. **Sin bloqueo de dictamen por cambio de año:** Una subactividad en `EN_REVISION` (incluyendo actividades marcadas como `es_rezago = true` o enviadas al cierre de diciembre) siempre puede ser dictaminada por la Jefa mientras su POA esté `AUTORIZADO`.

---

## 4. Restricciones Regionales y Culturales

- **Formato de fechas en UI:** Estrictamente notación latinoamericana **`DD/MM/AAAA`** (ej. `15/10/2026`).
- **Zona horaria operativa:** **`GMT-6` (`America/Mexico_City`)** para cortes de medianoche, vencimientos y semáforos. En base de datos y transporte JSON se usa siempre UTC (`Timestamptz` / ISO 8601).

---

## 5. Visión a Futuro y Hoja de Ruta (*Roadmap*)

El diseño actual deja preparadas las bases para las siguientes fases evolutivas sin requerir reescrituras destructivas:

| Fase / Iteración | Objetivo principal | Preparación ya contemplada |
| :--- | :--- | :--- |
| **Sprint 3 (Actual)** | Módulo de Supervisión y Dictamen de Jefatura (`US_04`–`US_07`), unificación de histórico inmutable, fixes transversales y pruebas unitarias Nivel 1 en `domain/`. | Contrato OpenAPI 3.0 + Stoplight Prism, `dictaminado_por_usuario_id`, fix Multi-Jefa en Dashboard. |
| **Sprint 4 — Autenticación y Gobernanza Multi-Jefa** | Login real con JWT/cookies seguras, gestión de sesiones y migración estructural de `jefa_id` desde `Contralor` hacia `CentroUniversitario` + centralización de `ScopeSeguridadPrisma`. | `JwtAuthGuard`, `PermisosGuard`, `ActorFactory` y `PERMISOS_POR_DEFECTO` ya operan desacoplados del login mock. |
| **Sprint 5 — Despliegue en VM y Calidad CI** | Despliegue en Máquina Virtual institucional (Docker multi-stage con usuarios no-root, GHCR, GitHub Actions por SSH, reverse proxy HTTPS para API y SeaweedFS), logs estructurados y suites E2E con `supertest`. | `Dockerfile` multi-stage, `docker-compose.prod.yml`, `IStoragePort` con `S3_PUBLIC_ENDPOINT` configurable. |
| **Iteración dedicada — Flujo de Oficios de Inicio** | Formalizar el arranque de Auditorías: Contralor solicita oficio (`SIN_EMPEZAR → SOLICITADO`), Jefa gestiona ante instancia externa y carga el oficio inmutable en S3 (`/oficios/`) habilitando `EN_PROGRESO`. Las Revisiones inician sin oficio. | Estados `SIN_EMPEZAR` / `SOLICITADO` / `EN_PROGRESO` y métodos `solicitarArranque()` / `habilitarProgreso()` ya existen en `SubactividadEntity`. |
| **Iteración futura — Modificatorio de POA y Notificaciones** | Clonación versionada de POAs autorizados (Modificatorio) y centro de notificaciones en tiempo real para solicitudes, envíos, devoluciones y vencimientos. | Modelo `Poa` preparado para evolucionar con versionado y UI ya contempla barra de notificaciones. |
