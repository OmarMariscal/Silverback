# 01 — Fundamentos de Negocio, Dominio Operativo y Visión del Producto

**Sistema:** Silverback (SIMA — Sistema Integral de Monitoreo de Auditorías — Contraloría Universitaria)  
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
3. **Trazabilidad inmutable:** Historial versionado e inalterable de cada envío, evidencia, observación/recomendación, comentario, dictamen y adscripción de personal.
4. **Colaboración concurrente y aislada:** Operación simultánea de múltiples Centros y múltiples Jefaturas con fronteras estrictas de confidencialidad y soporte nativo para rotaciones bienales.

---

## 2. Diccionario de Dominio (*Ubiquitous Language*)

Todo código, esquema de base de datos, contrato OpenAPI y texto de interfaz debe emplear estrictamente esta terminología:

### Entidades Organizacionales y de Gobernanza
| Término | Definición oficial |
| :--- | :--- |
| **Red Universitaria** | Ecosistema institucional que agrupa a los Centros Universitarios supervisados. |
| **Centro Universitario (CU)** | Dependencia administrativa base (ej. `CUCEI`, `CU Valles`, `CUCS`). Es la frontera natural de aislamiento, pertenencia de POAs y confidencialidad de los expedientes. |
| **Jurisdicción de Jefatura** | Subconjunto de Centros Universitarios asignados a una Jefa específica mediante `CentroUniversitario.jefa_id`. Silverback soporta múltiples Jefas coexistiendo de forma completamente aislada en la misma plataforma. |
| **Invitación Privada (`InvitacionUsuario`)** | Único mecanismo de registro en SIMA (no existe alta pública). Enlace criptográfico de un solo uso válido por 72 h para que el invitado cree su propia contraseña. |
| **Rotación Bienal / Intercambio Directo (`A ↔ B`)** | Proceso institucional cada dos años mediante el cual la Jefatura intercambia atómicamente el plantel de dos Contralores Titulares activos conservando POAs, evidencias y auditores en su Centro original. |
| **Baja Lógica (Inhabilitación)** | Cambio de `Usuario.estado` a `INACTIVO` con motivo institucional obligatorio (>= 10 caracteres). Revoca sesiones al instante y libera `centro_id = null` sin borrar jamás entregas, dictámenes ni historial de adscripciones (`HistorialAsignacionCentro`). |

### Roles del Sistema
| Rol (`RolUsuario`) | Responsabilidades clave | Frontera de acceso |
| :--- | :--- | :--- |
| **CONTRALOR_GENERAL** | Máxima autoridad de gobernanza: da de alta Centros Universitarios, asigna Jefas Titulares a cada plantel y puede invitar Jefaturas. *(Base backend en Sprint 4; vistas UI post-piloto).* | Toda la Red Universitaria. |
| **JEFA** (Jefatura Titular) | Supervisa KPIs de sus planteles, dictamina POAs y entregas de subactividades, emite invitaciones de Contralores/Auditores, ejecuta rotaciones bienales (`A ↔ B`), traslados, bajas lógicas y reactivaciones. **No redacta POAs.** | Únicamente los Centros Universitarios donde `CentroUniversitario.jefa_id` corresponde a su perfil (y el personal inactivo o sin centro cuyo último plantel o invitación pertenezca a su jurisdicción). |
| **CONTRALOR** (Titular de Centro) | Construye el POA anual de su Centro (máximo 1 titular activo por plantel), asigna auditores adscritos a su centro, sube evidencias/cédulas y solventa hallazgos. Si queda temporalmente sin centro asignado, solo visualiza la pantalla informativa `/sin-centro`. | Exclusivamente los POAs, actividades y evidencias de su **Centro Universitario vigente** (`centro_id`). Al rotar de plantel pierde acceso inmediato al anterior y gana visibilidad del nuevo. |
| **AUDITOR** (Auditor de Apoyo) | Apoya operativamente al Contralor en las actividades a las que sea asignado. Está adscrito al Centro Universitario (no al Contralor), por lo que permanece en su plantel durante rotaciones de titulares. | Solo las actividades de su **Centro Universitario vigente** donde figure en `ActividadAuditor`. |

### Entidades Operativas y Documentales
| Término | Definición oficial |
| :--- | :--- |
| **POA (Plan Operativo Anual)** | Documento rector anual que planifica y calendariza las actividades de un Centro Universitario (`@@unique([centro_id, anio_fiscal])`). Al autorizarse se convierte en **Ley Operativa** inmutable. Si un centro no tiene POA para el año fiscal vigente, se crea automáticamente en `BORRADOR` al consultarlo. |
| **Modificatorio** *(hoja de ruta — Sprint 5)* | Clon versionado de un POA autorizado para registrar ajustes oficiales al plan del año en curso sin destruir la historia legal del POA original. |
| **Banco de Actividades / Subactividades** | Catálogo institucional de plantillas sugeridas (títulos, justificaciones, objetivos, metas, indicadores y tareas) para agilizar el armado del POA. |
| **Actividad** | Proyecto o rubro principal dentro de un POA (ej. Folio `05`), compuesto por una ficha técnica, equipo auditor asignado y un conjunto de subactividades. Su avance (`porcentaje_global`) deriva del porcentaje de subactividades concluidas. |
| **Sub-actividad** | Unidad granular ejecutable y evaluable dentro de una Actividad (ej. Folio `05.1`). Posee tipo (`AUDITORIA` o `REVISION`), fechas planeadas, máquina de estados operativa y entregas versionadas. |
| **Entrega (`EntregaSubActividad`)** | Fotografía inmutable (Versión `1, 2, 3...`) de un envío realizado por el Contralor (`enviado_por_usuario_id`) junto con sus evidencias, su comentario de entrega y el posterior dictamen emitido por la Jefa (`dictaminado_por_usuario_id`). |
| **Evidencia / Cédula** | Documentos digitales (PDF, Excel, Word, PowerPoint, ZIP; máx. 50 MB) que respaldan el trabajo ejecutado. En rondas de solventación, los anexos adicionales suelen denominarse **Cédulas**. |
| **Observación / Recomendación** | Hallazgo formal numerado e inmutable emitido por la Jefatura sobre una entrega. Se denomina **Observación** cuando la subactividad es `AUDITORIA` y **Recomendación** cuando es `REVISION`. |
| **Semáforo** | Indicador de riesgo calculado por `SemaforoService` comparando la fecha actual contra la fecha límite (`A_TIEMPO`, `PRECAUCION`, `CRITICO`). |

---

## 3. Flujos Operativos Principales (*Core Workflows*)

### 3.1 Fase de Planeación — Ciclo de Vida del POA
1. **Elaboración (`BORRADOR`):** El Contralor crea las Actividades del año fiscal (manualmente o desde el Banco), asigna Auditores de apoyo adscritos a su mismo Centro y define/sincroniza sus Sub-actividades con fechas estrictamente dentro del año fiscal.
2. **Presentación (`EN_REVISION`):** El sistema valida integridad (campos textuales completos, fechas válidas, al menos una subactividad por actividad e inclusión de rezagos históricos del Centro) antes de enviar el POA a la Jefa. El Contralor puede cancelar el envío mientras no haya sido dictaminado.
3. **Dictamen de Planeación (`DEVUELTA` o `AUTORIZADO`):**
   - Si la Jefa devuelve el POA con observaciones (`mensaje_resolucion`), el Contralor corrige y vuelve a presentar.
   - Si la Jefa lo autoriza (`AUTORIZADO`), el POA se congela como **Ley Operativa** y habilita la Fase de Ejecución.

### 3.2 Fase de Ejecución — Ciclo de Entregas, Dictamen y Solventación
```text
SIN_EMPEZAR ──(solo Auditorías, Sprint 5)──▶ SOLICITADO ──(oficio autorizado)──▶ EN_PROGRESO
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
7. **Sin bloqueo de dictamen por cambio de año ni por vacancia de Contralor:** Una subactividad en `EN_REVISION` (incluyendo actividades marcadas como `es_rezago = true`, enviadas al cierre de diciembre o pertenecientes a un centro temporalmente sin Contralor Titular) siempre puede ser dictaminada por la Jefa mientras su POA esté `AUTORIZADO`.

---

## 4. Restricciones Regionales y Culturales

- **Formato de fechas en UI:** Estrictamente notación latinoamericana **`DD/MM/AAAA`** (ej. `15/10/2026`).
- **Zona horaria operativa:** **`GMT-6` (`America/Mexico_City`)** para cortes de medianoche, vencimientos y semáforos. En base de datos y transporte JSON se usa siempre UTC (`Timestamptz` / ISO 8601).

---

## 5. Visión a Futuro y Hoja de Ruta (*Roadmap*)

El diseño actual deja preparadas las bases para las siguientes fases evolutivas sin requerir reescrituras destructivas:

| Fase / Iteración | Objetivo principal | Estado / Preparación |
| :--- | :--- | :--- |
| **Sprint 3** | Módulo de Supervisión y Dictamen de Jefatura (`US_04`–`US_07`), histórico inmutable y pruebas Nivel 1. | Completado. |
| **Sprint 4 (Actual)** | Autenticación real con cookies `HttpOnly`, registro por invitación, recuperación de contraseña, gobernanza centrada en `CentroUniversitario`, rotación bienal `A ↔ B`, `CONTRALOR_GENERAL` en backend, Node 24, Mailpit y pruebas E2E Nivel 2 en CI (`US_08`–`US_13`). | En planeación / ejecución. |
| **Sprint 5 — Piloto Operativo (Oficios y Modificatorio)** | Flujo de solicitud y carga inmutable de Oficio de inicio para Auditorías (`SIN_EMPEZAR → SOLICITADO → EN_PROGRESO`) y clonación versionada de POAs autorizados (Modificatorio) para el piloto con Jefas y Contralores. | Estados `SOLICITADO` y prefijo S3 `/oficios/` reservados. |
| **Post-Piloto — Red Completa y Módulos Complementarios** | Vistas UI de `CONTRALOR_GENERAL`, despliegue en VM institucional a la red completa, módulos operativos de `AUDITOR`, centro de notificaciones y visor de `BitacoraSeguridad`. | Endpoints base de `CONTRALOR_GENERAL`, `bootstrap.ts`, `BitacoraSeguridad` y `Dockerfile`s en Node 24 listos desde Sprint 4. |