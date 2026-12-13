# 03 — Estándares de Ingeniería, Flujo Spec-Driven Development (SDD) y Trabajo con Agentes de IA

Este documento estandariza cómo el equipo de **4 integrantes** (2 Frontend: Visual + BFF; 2 Backend: Nuevos Módulos + Refactor/Fixes) planifica, especifica, implementa y valida cada iteración de Silverback, garantizando que tanto desarrolladores humanos como agentes de IA produzcan código consistente y libre de fricciones.

---

## 1. Estructura Oficial de la Carpeta `docs/`

```text
Silverback/
├── AGENTS.md                                   # Router breve para agentes de IA (reglas críticas)
├── backend/
│   └── openapi-spec.json                       # Fuente canónica VIVA de la API (autogenerada por NestJS)
└── docs/
    ├── architecture/                           # Conocimiento estructural permanente del proyecto
    │   ├── 01-dominio-y-lenguaje-ubicuo.md     # Contexto de negocio, roles, flujos y roadmap
    │   ├── 02-arquitectura-del-sistema.md      # Capas, seguridad, S3/SeaweedFS, Docker y excepciones
    │   ├── 03-estandares-y-flujo-sdd.md        # Este documento (metodología SDD, Git, pruebas, DoD)
    │   ├── 04-decisiones-arquitectonicas-adr.md# Registro de decisiones técnicas (ADRs)
    │   └── 05-arquitectura-frontend.md         # Convenciones Next.js, BFF, Zustand y UI (por completar)
    └── sprints/                                # Paquetes SDD autocontenidos por iteración
        └── <NN-slug-del-sprint>/               # Ej. 03-supervision-jefa/
            ├── spec.md                         # Alcance, cambios Prisma, máquina de estados y Gherkin
            ├── openapi.yaml                    # Contrato delta OpenAPI 3.0.3 (Postman + Prism)
            ├── backlog.md                      # Arquitectura de archivos, tarjetas Kanban y DoD
            └── mocks/                          # Prototipos HTML/Tailwind aprobados por estado
```

### Principio de Doble Fuente de Verdad (Delta vs. Canónica)
- **`docs/sprints/<NN-...>/openapi.yaml`** es el **contrato delta de diseño (Contract-First)** de esa iteración: se congela *antes* de escribir código para levantar **Stoplight Prism** y generar tipos en Frontend. Al cerrar el sprint queda como registro histórico inmutable.
- **`backend/openapi-spec.json`** es la **especificación canónica viva** de toda la API implementada (generada automáticamente desde los DTOs de NestJS en `src/main.ts`).

---

## 2. Ciclo de Vida de un Sprint en Metodología SDD

Cada iteración sigue cinco fases estrictas:

1. **Validación UX y Reglas de Negocio:** Aprobar los prototipos visuales (`mocks/*.html`) y cerrar los casos límite antes de escribir código.
2. **Especificación Formal (`spec.md`):** Documentar alcance, bloque *Fuera de Alcance* (anti-scope creep), cambios en `schema.prisma`, máquina de estados, matriz de errores (`CodigoDeViolacion` → HTTP) e Historias de Usuario en formato **Gherkin** con numeración correlativa global (`US_01`, `US_02`, `US_03` en Sprint 2; `US_04`–`US_07` en Sprint 3, etc.).
3. **Contrato API y Mock Server (`openapi.yaml`):** Redactar el contrato OpenAPI 3.0.3 con `examples` realistas por estado (`200`, `400`, `403`, `409`).
   - Levantar Prism en Docker:
     ```bash
     MOCK_OPENAPI_SPEC=sprints/03-supervision-jefa/openapi.yaml docker compose --profile mock up -d api_mock
     ```
   - El equipo Frontend genera los tipos TypeScript directamente desde el contrato:
     ```bash
     npx openapi-typescript ../docs/sprints/03-supervision-jefa/openapi.yaml -o src/types/api-supervision.d.ts
     ```
   - El equipo de pruebas importa el YAML en **Postman** o **Thunder Client**.
4. **PR Fundacional (`SETUP-01`) + Ejecución Paralela (4 Tracks):**
   - Primer paso del sprint (~30 min): fusionar en `develop` únicamente la migración Prisma, el paquete `docs/sprints/<sprint>/`, el servicio Prism en `docker-compose.yml` y los enums compartidos.
   - A partir de ese merge, los 4 integrantes trabajan en paralelo sin bloqueos:
     - **BE-1:** Nuevos módulos/endpoints, lógica de dominio y pruebas unitarias.
     - **BE-2:** Evolución retrocompatible de endpoints existentes, fixes transversales y seguridad.
     - **FE-BFF:** Tipos autogenerados, capa de servicios/BFF y stores de Zustand validados contra Prism.
     - **FE-UI:** Componentes visuales y vistas construidos contra las props tipadas y los mocks HTML.
5. **Integración y Demo Punta a Punta:** Frontend cambia la base URL de Prism (`:4010`) a NestJS (`:3000`), se ejecutan escenarios contra `seed.ts` actualizado y se valida el *Definition of Done*.

---

## 3. Protocolo para Trabajar con Agentes de IA (y Desarrollo Propio)

El repositorio está diseñado para que cada tarjeta pueda ser implementada indistintamente por un desarrollador humano o asistida por un agente de IA con la misma calidad:

### Plantilla de Prompt Recomendada para Delegar una Tarjeta
```text
Lee `AGENTS.md`, `docs/architecture/01-dominio-y-lenguaje-ubicuo.md`,
`docs/architecture/02-arquitectura-del-sistema.md` y la carpeta completa
`docs/sprints/<NN-slug>/`.

Implementa exclusivamente la tarjeta `<ID-TARJETA>` (ej. BE-03) definida en `backlog.md`:
- Respeta al 100 % el contrato de `openapi.yaml` y las invariantes de `spec.md`.
- No modifiques archivos asignados a otros tracks para evitar conflictos de merge.
- Al finalizar, ejecuta build, lint y tests pertinentes y reporta el resultado.
```

### Reglas de Higiene para Código Asistido por IA
- **Prohibido el "vibe coding" fuera de contrato:** Ningún cambio en rutas, nombres de propiedades o códigos HTTP se acepta sin actualizar primero `openapi.yaml` o `spec.md`.
- **Revisión humana obligatoria en PR:** Todo código generado o asistido por IA debe pasar revisión por un par del equipo verificando: (a) pureza de `src/domain/`, (b) protección IDOR Multi-Jefa, (c) ausencia de `any` y (d) inmutabilidad histórica.

---

## 4. Convenciones de Código, Git y Pull Requests

### GitHub Flow Adaptado
- **Ramas protegidas:** `main` (producción) y `develop` (integración del sprint).
- **Ramas de trabajo desde `develop`:**
  - `feat/<id-tarjeta>-<descripcion-corta>` (ej. `feat/be-03-endpoints-supervision-jefa`)
  - `fix/<id-tarjeta>-<descripcion-corta>` (ej. `fix/be-08-aislamiento-dashboard-jefa`)
  - `docs/<descripcion-corta>` (ej. `docs/architecture-base-sdd`)
  - `test/<id-tarjeta>-<descripcion-corta>` (ej. `test/be-02-dictamen-dominio`)
- **Commits semánticos (Conventional Commits):** `feat(actividades): ...`, `fix(dashboard): ...`, `refactor(storage): ...`, `test(domain): ...`, `docs(sprint-03): ...`.
- **PRs atómicos:** Un PR por tarjeta (o máximo dos tarjetas dependientes del mismo track), siempre contra `develop`, usando la plantilla `.github/pull_request_template.md`.

### Convenciones de Nombrado y Contratos
- **JSON / SQL / DTO properties:** `snake_case` (`numero_secuencia`, `estado_solvencia`, `autorizada_con_pendientes`).
- **TypeScript clases y tipos:** `PascalCase` (`SubactividadEntity`, `DictaminarDevolucionRequestDto`).
- **Variables, métodos y path params:** `camelCase` (`subActividadId`, `dictaminarAprobacion`).
- **Archivos:** `kebab-case` con sufijo de rol (`*.entity.ts`, `*.service.ts`, `*.controller.ts`, `*.repository.ts`, `*.mapper.ts`, `*.request.dto.ts`, `*.response.dto.ts`, `*.spec.ts`).
- **Retrocompatibilidad en endpoints existentes:** Los cambios sobre rutas ya consumidas por Frontend deben ser **estrictamente aditivos** (no renombrar ni cambiar el tipo de campos existentes sin coordinación explícita).

---

## 5. Estrategia Progresiva de Pruebas Automatizadas

Para adoptar testing de forma sostenible sin frenar la entrega de valor, Silverback aplica un plan en dos niveles:

| Nivel | Alcance | Cuándo aplica | Características |
| :--- | :--- | :--- | :--- |
| **Nivel 1 — Dominio Puro** | `src/domain/**/*.spec.ts` | **Obligatorio desde Sprint 3** | TypeScript puro en Jest, sin NestJS, sin Prisma, ejecución en milisegundos. Cubre máquinas de estado, cálculos de KPI/semáforo, reglas de archivos e invariantes de dictamen. |
| **Nivel 2 — Integración y E2E + CI Gates** | `backend/test/*.e2e-spec.ts` + `.github/workflows/ci.yml` | **Sprint 4 / Pre-despliegue VM** | Suites con `supertest` sobre PostgreSQL de pruebas, validación real Multi-Jefa con JWT y bloqueo automático de merge en CI si falla `lint`, `build` o `test`. |

---

## 6. Definition of Done (DoD) General

Ninguna tarjeta o PR se mueve a *Done* hasta cumplir los seis puntos:
1. Compilación limpia (`npm run build`) en el workspace afectado.
2. Cero errores de lint (`npm run lint`) y cero usos nuevos de `any`.
3. Contrato 100 % alineado con `openapi.yaml` (y `openapi-spec.json` actualizado en Backend).
4. Validación explícita de permisos y aislamiento IDOR (Contralor / Jefa 1 / Jefa 2).
5. Pruebas unitarias en verde (`npm test`) para toda regla nueva o modificada en `src/domain/`.
6. Verificación manual o automatizada del escenario Gherkin correspondiente en el entorno Docker local.
