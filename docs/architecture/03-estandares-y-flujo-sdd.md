# 03 — Estándares de Ingeniería, Flujo Spec-Driven Development (SDD) y Trabajo con Agentes de IA

Este documento estandariza cómo el equipo de **4 integrantes** (2 Frontend: Visual + BFF; 2 Backend: Nuevos Módulos + Refactor/Gobernanza) planifica, especifica, implementa y valida cada iteración de Silverback, garantizando que tanto desarrolladores humanos como agentes de IA produzcan código consistente y libre de fricciones.

## 1. Estructura Oficial de la Carpeta `docs/`

```
Silverback/
├── AGENTS.md                                   # Router breve para agentes de IA (reglas críticas)
├── backend/
│   └── openapi-spec.json                       # Fuente canónica VIVA de la API (autogenerada por NestJS)
└── docs/
    ├── architecture/                           # Conocimiento estructural permanente del proyecto
    │   ├── 01-dominio-y-lenguaje-ubicuo.md     # Contexto de negocio, roles, flujos y roadmap
    │   ├── 02-arquitectura-del-sistema.md      # Capas, seguridad, S3/SeaweedFS, Mailpit, Docker y excepciones
    │   ├── 03-estandares-y-flujo-sdd.md        # Este documento (metodología SDD, Git, pruebas, DoD)
    │   ├── 04-decisiones-arquitectonicas-adr.md# Registro de decisiones técnicas (ADRs)
    │   └── 05-arquitectura-frontend.md         # Convenciones Next.js, Auth HttpOnly, BFF, Zustand y UI
    └── sprints/                                # Paquetes SDD autocontenidos por iteración
        └── <NN-slug-del-sprint>/               # Ej. 04-auth-y-gobernanza/
            ├── spec.md                         # Alcance, Glosario exacto, Prisma, Blast Radius, invariantes y Gherkin
            ├── openapi.yaml                    # Contrato delta OpenAPI 3.0.3 (Postman + Prism)
            ├── backlog.md                      # Propiedad de archivos, Merge Gates, tarjetas Kanban y DoD
            └── mocks/                          # Prototipos HTML/Tailwind aprobados por estado

```

### Principio de Doble Fuente de Verdad (Delta vs. Canónica)

* **`docs/sprints/<NN-...>/openapi.yaml`** es el **contrato delta de diseño (Contract-First)** de esa iteración: se congela *antes* de escribir código para levantar **Stoplight Prism** y generar tipos en Frontend. Al cerrar el sprint queda como registro histórico inmutable.

* **`backend/openapi-spec.json`** es la **especificación canónica viva** de toda la API implementada (generada automáticamente desde los DTOs de NestJS en `src/main.ts`).

## 2. Ciclo de Vida de un Sprint en Metodología SDD

Cada iteración sigue cinco fases estrictas:

1. **Validación UX y Reglas de Negocio:** Aprobar los prototipos visuales (`mocks/*.html`) y cerrar los casos límite antes de escribir código.

2. **Especificación Formal (`spec.md`):** Documentar alcance, bloque *Fuera de Alcance* (anti-scope creep), **Glosario de Identificadores Exactos**, cambios en `schema.prisma`, **Mapa de Impacto (*Blast Radius*)** para cambios transversales, máquina de estados, matriz de errores (`CodigoDeViolacion` → HTTP) e Historias de Usuario en formato **Gherkin** con numeración correlativa global (`US_01`–`US_03` en Sprint 2; `US_04`–`US_07` en Sprint 3; `US_08`–`US_13` en Sprint 4, etc.).

3. **Contrato API y Mock Server (`openapi.yaml`):** Redactar el contrato OpenAPI 3.0.3 con `examples` realistas por estado (`200`, `201`, `400`, `401`, `403`, `409`, `429`).

   * Levantar Prism en Docker:

     ```
     MOCK_OPENAPI_SPEC=sprints/04-auth-y-gobernanza/openapi.yaml docker compose --profile mock up -d api_mock
     
     ```

   * El equipo Frontend genera los tipos TypeScript directamente desde el contrato:

     ```
     npx openapi-typescript ../docs/sprints/04-auth-y-gobernanza/openapi.yaml -o src/types/generated/auth-gobernanza.d.ts
     
     ```

   * El equipo de pruebas importa el YAML en **Postman** o **Thunder Client**.

4. **PR Fundacional (`SETUP-01` / `SETUP-02`) + *Merge Gates* + Ejecución Paralela (4 Tracks):**

   * Primer paso del sprint: fusionar en `develop` la documentación SDD, la migración Prisma, infraestructura Docker y el núcleo compartido de Backend (`Merge Gate 1`), y los contratos de props en Frontend (`Merge Gate 2`).

   * A partir de los *Merge Gates*, los 4 integrantes trabajan en paralelo sin bloqueos ni conflictos de archivos:

     * **BE-1:** Nuevos módulos/endpoints, lógica de dominio y pruebas Nivel 1.

     * **BE-2:** Evolución retrocompatible de módulos existentes, gobernanza transversal, seeds/bootstrap y pruebas Nivel 2 (E2E) + CI.

     * **FE-BFF:** Tipos autogenerados, middleware, capa de servicios/BFF, adapters y stores de Zustand validados contra Prism.

     * **FE-UI:** Componentes visuales y modales presentacionales puros construidos contra las props tipadas y los mocks HTML.

5. **Integración y Demo Punta a Punta (`Merge Gate 3`):** Frontend cambia de Prism (`:4010`) a NestJS (`:3000`), se ejecutan escenarios contra `seed.ts` + Mailpit (`:8025`) y se valida el *Definition of Done*.

## 3. Protocolo para Trabajar con Agentes de IA (y Desarrollo Propio)

El repositorio está diseñado para que cada tarjeta pueda ser implementada indistintamente por un desarrollador humano o asistida por un agente de IA con la misma calidad:

### Plantilla de Prompt Recomendada para Delegar una Tarjeta

```
Lee `AGENTS.md`, `docs/architecture/01-dominio-y-lenguaje-ubicuo.md`,
`docs/architecture/02-arquitectura-del-sistema.md` (o `05-arquitectura-frontend.md` si es Frontend)
y la carpeta completa `docs/sprints/<NN-slug>/`.

Implementa exclusivamente la tarjeta `<ID-TARJETA>` (ej. BE-03) definida en `backlog.md`:
- Respeta al 100 % el Glosario de Identificadores Exactos, el contrato de `openapi.yaml` y las invariantes de `spec.md`.
- No modifiques archivos asignados a otros tracks para evitar conflictos de merge.
- Al finalizar, ejecuta build, lint y tests pertinentes y reporta el resultado.

```

### Reglas de Higiene para Código Asistido por IA

* **Prohibido el "vibe coding" fuera de contrato:** Ningún cambio en rutas, nombres de propiedades o códigos HTTP se acepta sin actualizar primero `openapi.yaml` o `spec.md`.

* **Revisión humana obligatoria en PR:** Todo código generado o asistido por IA debe pasar revisión por un par del equipo verificando: (a) pureza de `src/domain/`, (b) protección IDOR vía `ScopeSeguridadPrisma`, (c) ausencia de `any`, (d) ausencia de tokens en `localStorage` o bypass de auth y (e) inmutabilidad histórica.

## 4. Convenciones de Código, Git y Pull Requests

### GitHub Flow Adaptado

* **Ramas protegidas:** `main` (producción) y `develop` (integración del sprint).

* **Ramas de trabajo desde `develop`:**

  * `feat/<id-tarjeta>-<descripcion-corta>` (ej. `feat/be-03-modulo-personal-rotacion`)

  * `fix/<id-tarjeta>-<descripcion-corta>` (ej. `fix/fe-bff-04-retrocompatibilidad-centros-vacantes`)

  * `refactor/<id-tarjeta>-<descripcion-corta>` (ej. `refactor/be-05-dominio-gobernanza-centros`)

  * `chore/<id-tarjeta>-<descripcion-corta>` (ej. `chore/setup-01-infra-prisma-sprint-04`)

  * `test/<id-tarjeta>-<descripcion-corta>` (ej. `test/be-08-e2e-seguridad-y-ci`)

* **Commits semánticos (Conventional Commits):** `feat(auth): ...`, `fix(poas): ...`, `refactor(domain): ...`, `test(e2e): ...`, `docs(sprint-04): ...`.

* **PRs atómicos:** Un PR por tarjeta (o máximo dos tarjetas dependientes del mismo track), siempre contra `develop`, usando la plantilla `.github/pull_request_template.md`.

### Convenciones de Nombrado y Contratos

* **JSON / SQL / DTO properties:** `snake_case` (`numero_secuencia`, `recordar_dispositivo`, `motivo_baja`).

* **TypeScript clases y tipos:** `PascalCase` (`InvitacionEntity`, `AuthLoginRequestDto`).

* **Variables, métodos y path params:** `camelCase` (`subActividadId`, `usuarioId`, `intercambiarContralores`).

* **Archivos:** `kebab-case` con sufijo de rol (`*.entity.ts`, `*.service.ts`, `*.controller.ts`, `*.repository.ts`, `*.mapper.ts`, `*.request.dto.ts`, `*.response.dto.ts`, `*.spec.ts`, `*.e2e-spec.ts`).

* **Retrocompatibilidad en endpoints existentes:** Los cambios sobre rutas ya consumidas por Frontend deben ser **estrictamente aditivos** (o coordinados en la Matriz de Retrocompatibilidad de `backlog.md`).

## 5. Estrategia de Pruebas Automatizadas (Nivel 1 y Nivel 2 Activos)

| Nivel | Alcance | Estado | Características | 
| ----- | ----- | ----- | ----- | 
| **Nivel 1 — Dominio Puro y Guards** | `src/domain/**/*.spec.ts`, `src/core/guards/*.spec.ts` | **Obligatorio desde Sprint 3** | TypeScript puro en Jest, sin base de datos, ejecución en milisegundos. Cubre máquinas de estado, políticas de credenciales, invitaciones, gobernanza y `JwtAuthGuard`. | 
| **Nivel 2 — Integración y E2E + CI Gates** | `backend/test/*.e2e-spec.ts` + `.github/workflows/ci.yml` | **Obligatorio desde Sprint 4** | Suites con `supertest.agent()` (cookie jars reales + `X-Requested-With`), `InMemoryMailSpy` (sobrescribiendo `IMailPort`) y PostgreSQL 15 real (`--runInBand` + `TRUNCATE ... CASCADE`). Bloquea merge en CI si falla `lint`, `test`, `test:e2e` o `build`. | 

## 6. Definition of Done (DoD) General

Ninguna tarjeta o PR se mueve a *Done* hasta cumplir los siete puntos:

1. Compilación limpia (`npm run build`) en el workspace afectado.

2. Cero errores de lint (`npm run lint`) y cero usos nuevos de `any`.

3. Contrato 100 % alineado con `openapi.yaml` (y `openapi-spec.json` actualizado en Backend).

4. Validación explícita de permisos, cookies `HttpOnly` (cero `localStorage` / `x-mock-*`) y aislamiento IDOR vía `ScopeSeguridadPrisma`.

5. Pruebas Nivel 1 en verde (`npm test`) para toda regla nueva o modificada en `src/domain/` o `guards/`.

6. Pruebas Nivel 2 (`npm run test:e2e`) y *Quality Gates* de CI en verde.

7. Verificación manual o automatizada del escenario Gherkin correspondiente en el entorno Docker local (incluyendo Mailpit en `:8025` cuando involucre correos).