# Guía de Contribución para Silverback (SIMA)

Bienvenido al repositorio oficial de **Silverback / SIMA (Sistema Integral de Gestión y Auditoría)**. Este documento establece el flujo de trabajo diario con **Git, Docker, Prisma, SeaweedFS y Stoplight Prism** que el equipo **MonkeyCode** (y cualquier agente de IA colaborador) debe seguir para mantener un desarrollo limpio, paralelo y profesional.

> **Documentación de Arquitectura y Specs (Lectura recomendada):**
> - Punto de entrada técnico / Agentes IA: [`AGENTS.md`](./AGENTS.md)
> - Dominio, Arquitectura, SDD y ADRs: [`docs/architecture/`](./docs/architecture/)
> - Especificaciones, contratos OpenAPI y backlogs por sprint: [`docs/sprints/`](./docs/sprints/)

---

## 1. Arquitectura del Repositorio (Monorepo con Docker)

Silverback opera como un **Monorepo** orquestado con **Docker Compose** sobre la red `silverback_network`:

* **`db` (PostgreSQL 15 Alpine)**: Base de datos relacional con volumen persistente (`pgdata_dev`), puerto `5432`.
* **`s3_storage` (SeaweedFS)**: Almacenamiento de objetos S3-compatible para evidencias y cédulas. Expone API S3 en `http://localhost:9000` y visor web Filer en `http://localhost:9001`.
* **`backend/` (NestJS 11 + Prisma 7 + TypeScript)**: API REST con Clean Architecture / DDD (`/api/v1`), Swagger en `/api/docs` y exportación automática de `backend/openapi-spec.json`.
* **`frontend/` (Next.js 16 + React 19 + Tailwind CSS v4 + Zustand 5)**: Interfaz reactiva para Jefatura y Contraloría en `http://localhost:3001`.
* **`api_mock` (Stoplight Prism 5 — perfil opcional `mock`)**: Mock Server Contract-First en `http://localhost:4010` alimentado por `docs/sprints/<sprint>/openapi.yaml` para desarrollo en paralelo Frontend/Backend.

### Hot-Reload en Local
Los volúmenes `./backend:/app` y `./frontend:/app` reflejan automáticamente tus ediciones y cambios de rama (`git switch` / `git pull`) dentro de los contenedores.

---

## 2. Flujo de Trabajo en Git (GitFlow Adaptado)

* **`main`**: Código estable y desplegable a producción. *(Protegida)*
* **`develop`**: Rama principal de integración del sprint. *(Protegida)*
* **`feature/<id-tarjeta>-<descripcion>`**: Nuevas funcionalidades (ej. `feature/be-03-endpoints-supervision-jefa`).
* **`fix/<id-tarjeta>-<descripcion>`**: Correcciones de bugs o fixes técnicos (ej. `fix/be-08-aislamiento-dashboard-jefa`).
* **`docs/<descripcion>`**: Documentación de arquitectura o especificaciones SDD.
* **`test/<id-tarjeta>-<descripcion>`**: Adición o mejora de pruebas automatizadas.

> **Regla de Oro:** Prohibido hacer `push` directo a `develop` ni a `main`. Todo cambio entra mediante **Pull Request (PR)** revisado y aprobado por al menos un integrante del equipo.

---

## 3. Rutina del Día a Día: Git + Docker Paso a Paso

### Paso 0: Prerrequisito
Abre **Docker Desktop** y confirma que el motor está en ejecución (*Engine running*).

### Paso 1: Levantar el entorno
Desde la **raíz del proyecto** (`Silverback/`):
```bash
# Entorno base (PostgreSQL + SeaweedFS + Backend + Frontend)
docker compose up -d

# Opcional — Levantar también el Mock Server (Stoplight Prism en :4010)
docker compose --profile mock up -d api_mock
```

### Paso 2: Sincronizar `develop` y crear tu rama
```bash
git switch develop
git pull origin develop
git switch -c feature/be-03-mi-tarjeta
```
Antes de abrir tu PR, actualiza tu rama contra `develop` (`git fetch origin && git rebase origin/develop`).

### Paso 3: URLs locales de trabajo
* **Frontend (Next.js):** `http://localhost:3001`
* **Backend API (NestJS):** `http://localhost:3000/api/v1`
* **Swagger Docs (API viva):** `http://localhost:3000/api/docs`
* **Mock Server (Prism, si está activo):** `http://localhost:4010/api/v1`
* **SeaweedFS API S3:** `http://localhost:9000`
* **SeaweedFS Visor Web (Filer):** `http://localhost:9001`

Para revisar logs en tiempo real:
```bash
docker compose logs -f backend
# o todos los servicios:
docker compose logs -f
```

### Paso 4: Sincronizar cambios de otros compañeros
* **Si cambió algún `package.json`:**
  ```bash
  docker compose up -d --build
  ```
* **Si cambió `backend/prisma/schema.prisma` o `backend/prisma/seed.ts`:**
  ```bash
  docker exec -it silverback_api_dev sh
  npx prisma migrate dev
  npx prisma generate
  npx prisma db seed
  exit
  ```
  *(Correr `prisma db seed` reemplaza los datos locales por la semilla oficial del sprint).*

### Paso 5: Guardar avances y abrir Pull Request
```bash
git status
git add .
git commit -m "feat(actividades): implementa dictamen de devolucion acumulativo"
git push origin feature/be-03-mi-tarjeta
```
Abre el PR hacia `develop` llenando `.github/pull_request_template.md`.

### Paso 6: Cerrar la jornada
```bash
docker compose stop
```

---

## 4. Trabajo Contract-First con OpenAPI y Stoplight Prism (SDD)

Cada sprint cuenta con su carpeta autocontenida en `docs/sprints/<NN-slug>/` (`spec.md`, `openapi.yaml`, `backlog.md`, `mocks/`).

* **Levantar Prism apuntando a un sprint específico:**
  ```bash
  MOCK_OPENAPI_SPEC=sprints/03-supervision-jefa/openapi.yaml docker compose --profile mock up -d api_mock
  ```
* **Probar escenarios específicos en Prism** enviando el header `Prefer`:
  * `Prefer: example=auditoria_en_revision_v3`
  * `Prefer: code=409, example=confirmacion_salvedades_requerida`
* **Autogenerar tipos TypeScript en Frontend desde OpenAPI:**
  ```bash
  cd frontend
  npx openapi-typescript ../docs/sprints/03-supervision-jefa/openapi.yaml -o src/types/generated/supervision-jefa.d.ts
  ```
* **Importar en Postman:** *Import → File* seleccionando el `openapi.yaml` del sprint para obtener la colección completa con ejemplos.

---

## 5. Guía Rápida de Comandos de Docker

| Comando | Acción | Cuándo usarlo |
| :--- | :--- | :--- |
| `docker compose up -d` | Inicia contenedores base en segundo plano. | Al comenzar a trabajar. |
| `docker compose --profile mock up -d api_mock` | Inicia Stoplight Prism en `:4010`. | Cuando Frontend o QA trabaje contra el contrato OpenAPI mock. |
| `docker compose stop` | Pausa contenedores sin borrar volúmenes. | Al terminar la jornada. |
| `docker compose down` | Apaga y elimina contenedores/red (conserva DB y S3). | Para reiniciar limpiamente el entorno. |
| `docker compose down -v` | **Elimina contenedores y volúmenes (`pgdata_dev` y `s3_data_dev`).** | Solo si necesitas resetear DB y archivos S3 desde cero. |
| `docker compose up -d --build` | Reconstruye imágenes Docker. | Cuando cambien dependencias en `package.json`. |
| `docker exec -it silverback_api_dev sh` | Consola interactiva dentro del backend. | Para correr comandos de Prisma o Jest en el contenedor. |
| `npm run db:studio` | Abre Prisma Studio local en `http://localhost:5556`. | Para inspeccionar tablas y datos en navegador. |

---

## 6. Convención de Commits (Conventional Commits)

Formato: `tipo(alcance): descripción breve en minúsculas y modo imperativo`.

* `feat(...)`: Nueva funcionalidad (ej. `feat(supervision): agrega endpoint de autorizacion con salvedades`).
* `fix(...)`: Corrección de error (ej. `fix(dashboard): filtra kpis de jefa por jurisdiccion`).
* `refactor(...)`: Reestructuración sin cambiar comportamiento (ej. `refactor(frontend): mueve adaptacion de store a hook con useMemo`).
* `test(...)`: Pruebas unitarias o de integración (ej. `test(domain): agrega pruebas unitarias de dictamen en subactividad`).
* `docs(...)`: Documentación, specs SDD o contratos OpenAPI (ej. `docs(architecture): agrega guia de arquitectura frontend`).
* `chore(...)`: Tooling, Docker o dependencias (ej. `chore(docker): agrega servicio stoplight prism`).

---

## 7. Base de Datos, Prisma Studio y Alternativa Neon

* **Prisma Studio:** Con los contenedores activos, ejecuta en una terminal local (fuera del contenedor):
  ```bash
  npm run db:studio
  ```
  Se abrirá en `http://localhost:5556`. También puedes conectar DBeaver / TablePlus a `localhost:5432` con las credenciales de tu `.env`.
* **Alternativa temporal con Neon (nube):** Si requieres conectar a Neon, cambia `DATABASE_URL` en `docker-compose.yml` a `${DATABASE_URL}`, configura tu connection string de Neon en `.env` en la raíz y reinicia con `docker compose down && docker compose up -d`.

---

## 8. Requisitos Obligatorios Antes de Abrir un Pull Request

Verifica los comandos del workspace que modificaste:

**Backend (`backend/`):**
```bash
npm --prefix backend run lint
npm --prefix backend run build
npm --prefix backend run test
```

**Frontend (`frontend/`):**
```bash
npm --prefix frontend run lint
npm --prefix frontend run build
```

**Verificaciones adicionales en todo PR:**
1. Sin archivos `.env` reales, contraseñas ni tokens en el diff.
2. Cero usos nuevos de `any` en TypeScript.
3. Si el PR agrega o modifica endpoints, verificar que `backend/openapi-spec.json` coincida con `docs/sprints/<sprint>/openapi.yaml`.
4. Si el PR toca lógica de negocio en `backend/src/domain/`, incluir o actualizar sus pruebas unitarias (`*.spec.ts`).
5. Completar la plantilla de Pull Request describiendo alcance, tarjeta del backlog y pasos de verificación.
