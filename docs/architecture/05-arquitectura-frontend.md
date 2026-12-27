# 05 — Arquitectura Frontend (Next.js, Auth `HttpOnly`, Capa BFF/Adapters, Zustand y UI)

Este documento define la arquitectura del frontend de **Silverback (SIMA)**, la división de responsabilidades entre los dos perfiles de Frontend (**FE-BFF** y **FE-UI**), los patrones obligatorios de flujo de datos, el modelo de autenticación con cookies `HttpOnly` y los estándares de calidad vigentes.

---

## 1. Stack Técnico Verificado (`frontend/package.json`)

| Pieza | Tecnología / Versión | Uso en Silverback |
| :--- | :--- | :--- |
| **Framework** | Next.js `16.2.9` (App Router, `output: 'standalone'`) | Enrutamiento por rol, `middleware.ts` server-side, layouts compartidos y empaquetado optimizado para Docker en Node 24. |
| **UI / Runtime** | React `19.2.4`, TypeScript `5.x`, `@types/node ^24` | Componentes funcionales estrictamente tipados. |
| **Estilos** | Tailwind CSS `4.x` (`@tailwindcss/postcss`) | Diseño responsivo y tokens visuales SIMA (`#15274D`, `#E5A93B`, `#A61C3C`, `slate` / `indigo` / `emerald` / `amber` / `red`). |
| **Estado Global** | Zustand `5.0.14` | Stores modulares por dominio funcional (`auth`, `layout`, `personal`, `poa`, `poa-supervision`, `subactividades-entrega`, `subactividades-supervision`, `actividades`, `dashboard`). |
| **Cliente HTTP** | Axios `1.18.1` | Instancia centralizada en `src/services/api.ts` con `withCredentials: true`, cola *single-flight* de refresh y subidas binarias `PUT` directas a S3/SeaweedFS. |
| **Linting** | ESLint `9.x` (`eslint-config-next/core-web-vitals` + `typescript`) | Control de calidad y reglas de hooks/React 19. |

---

## 2. Estructura de Carpetas y Fronteras de Equipo

Para habilitar trabajo 100 % en paralelo sin conflictos de *merge*, `frontend/src/` mantiene fronteras claras entre **FE-BFF** (contrato, middleware, servicios, adapters, stores y ensamblaje de páginas) y **FE-UI** (componentes visuales puros):

```text
frontend/src/
├── middleware.ts                     # [FE-BFF] Protección server-side por cookies HttpOnly (+ modo Prism en dev)
├── app/                              # [FE-BFF] App Router: Layouts y páginas contenedoras
│   ├── page.tsx                      # Resuelve ruta inicial según auth.store (/login, /sin-centro o /{rol}/dashboard)
│   ├── (auth)/                       # Rutas públicas con AuthSplitLayout
│   │   ├── login/page.tsx
│   │   ├── recuperar-password/page.tsx
│   │   ├── restablecer-password/page.tsx   # Limpia ?token= con window.history.replaceState
│   │   └── invitacion/page.tsx             # Limpia ?token= con window.history.replaceState
│   ├── sin-centro/page.tsx           # Fuera de RoleShell (Contralor/Auditor activo sin centro asignado)
│   └── (dashboard)/
│       ├── layout.tsx                # Shell compartido por rol
│       ├── contralor/
│       │   ├── dashboard/page.tsx
│       │   ├── poa/page.tsx
│       │   ├── poa/subactividades/[subActividadId]/page.tsx
│       │   └── actividades/
│       │       ├── page.tsx
│       │       └── [subActividadId]/page.tsx
│       └── jefa/
│           ├── dashboard/page.tsx
│           ├── poa/page.tsx
│           ├── usuarios/page.tsx     # Gestión de Usuarios, Centros, Invitaciones y Rotación Bienal
│           └── actividades/
│               ├── page.tsx
│               └── [subActividadId]/page.tsx
├── modules/
│   └── perfiles/                     # Shell de navegación y menús por rol (role-shell, role-menu)
├── components/                       # [FE-UI] Componentes visuales puros (reciben props tipadas)
│   ├── ui/                           # Primitivos reutilizables (HeaderPoa con dropdown de perfil, botones, estados de carga)
│   ├── auth/                         # AuthSplitLayout, PasswordInputToggle, ChecklistPoliticaPassword, vistas auth y modales de contraseña/logout
│   ├── personal/                     # Contenedor, tarjetas, tabla, estados vacíos y 8 modales de /jefa/usuarios
│   ├── poa/                          # Componentes de dominio POA
│   └── subactividades/               # Componentes de ejecución/histórico (contralor) y supervisión/dictamen (jefa)
├── types/                            # [FE-BFF] Separación estricta de tipos API vs. UI
│   ├── generated/                    # Tipos autogenerados vía `openapi-typescript`
│   ├── roles.ts                      # CONTRALOR_GENERAL | JEFA | CONTRALOR | AUDITOR (sin ADMIN)
│   ├── *-api.ts                      # DTOs crudos del backend (`snake_case`)
│   └── *-contratos.ts                # Contratos de Props limpias para FE-UI (`camelCase`)
├── services/                         # [FE-BFF] Capa de acceso HTTP y adaptación
│   ├── api.ts                        # Cliente Axios central (withCredentials, X-Requested-With, single-flight refresh, extraerErrorApi)
│   ├── *.service.ts                  # Llamadas HTTP puras contra `/api/v1` (o Prism `:4010`)
│   └── *.adapter.ts                  # Funciones puras de transformación DTO (`snake_case`) → UI (`camelCase`)
├── store/                            # [FE-BFF] Stores de Zustand por dominio (solo estado serializable + acciones)
├── hooks/                            # [FE-BFF] Hooks conectores (store + `useMemo` con adapters)
└── lib/                              # [COMPARTIDO] Utilidades transversales (date-formatter GMT-6, terminologia-actividad, evidencias-helper)
```

### Regla de Oro de Fronteras
- **Componentes en `src/components/**`:** Son **presentacionales (dumb)**. No importan Axios, no llaman a `services/*.service.ts` y no conocen detalles del backend (`snake_case`). Reciben datos y callbacks únicamente mediante interfaces definidas en `src/types/*-contratos.ts`.
- **Páginas en `src/app/**` y hooks en `src/hooks/**`:** Conectan los stores de Zustand + adapters con los componentes visuales.
- **Convención de rutas por rol:** Toda nueva ruta operativa debe crearse bajo su rol explícito (`/contralor/...` o `/jefa/...`). Evitar ampliar la ruta genérica heredada `/[perfil]/...`.

---

## 3. Flujo Unidireccional de Datos (Patrón Client-BFF + Adapter)

```text
Backend NestJS (:3000) o Stoplight Prism (:4010)
        │  JSON (snake_case, ISO 8601 UTC) + Cookies HttpOnly
        ▼
services/*.service.ts        ── Usa instancia `api.ts`; tipado con `types/*-api.ts`
        │
        ▼
store/*.store.ts (Zustand)   ── Guarda estado crudo/normalizado, loading, errores y acciones async
        │
        ▼
hooks/use*.ts + services/*.adapter.ts
        │  Transformación pura con `useMemo` (DTO → Props `camelCase`, fechas `DD/MM/AAAA`)
        ▼
components/**/*.tsx          ── Render puro basado en `types/*-contratos.ts`
```

---

## 4. Estándares Arquitectónicos Obligatorios

### 4.1 Evitar objetos/callbacks nuevos dentro de *computed getters* de Zustand
- Los stores de Zustand almacenan **únicamente estado serializable y acciones estables**.
- La transformación con `*.adapter.ts` se ejecuta en un **hook conector** (`use-supervision-subactividad.ts`, `use-gestion-personal.ts`) o en la página contenedora envuelto en **`useMemo`** sobre selectores atómicos (`useStore((s) => s.resumenRaw)`).

### 4.2 Tipos Contract-First desde OpenAPI (`openapi-typescript`)
- En cada sprint SDD, FE-BFF genera los tipos base directo desde el contrato YAML:
  ```bash
  npx openapi-typescript ../docs/sprints/04-auth-y-gobernanza/openapi.yaml -o src/types/generated/auth-gobernanza.d.ts
  ```
- Los archivos `src/types/*-api.ts` re-exportan alias limpios desde `src/types/generated/` para que cualquier desviación del contrato falle en tiempo de compilación (`tsc`).

### 4.3 Normalización centralizada de errores HTTP (`400`, `401`, `403`, `409`, `429`)
- `src/services/api.ts` centraliza `extraerErrorApi(error): ApiErrorNormalizado`:
  ```ts
  export interface ApiErrorNormalizado {
    statusCode: number;
    message: string;
    violationCode?: string;
    detalles?: Record<string, unknown>;
  }
  ```
- Permite reaccionar determinísticamente en los stores ante códigos como `CREDENCIALES_INVALIDAS`, `CUENTA_INACTIVA`, `SESION_REVOCADA`, `TOKEN_INVALIDO_O_EXPIRADO`, `SIN_CENTRO_ASIGNADO`, `ACCESO_DENEGADO`, `USUARIO_EXISTENTE_INACTIVO`, `CENTRO_CON_CONTRALOR_ACTIVO`, `CONFIRMACION_SALVEDADES_REQUERIDA`, `CONFLICTO_CONCURRENCIA` y `CUENTA_BLOQUEADA_TEMPORALMENTE`.

### 4.4 Utilidad única de fechas (`DD/MM/AAAA` + `GMT-6`) y diccionario semántico
1. `src/lib/date-formatter.ts`: usa `Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', ... })` para producir `DD/MM/AAAA` y `DD/MM/AAAA, HH:mm hrs` de forma idéntica en cualquier máquina.
2. `src/lib/terminologia-actividad.ts`: recibe `'AUDITORIA' | 'REVISION'` y devuelve el diccionario de etiquetas (`Observación` / `Observaciones` / `Obs` vs. `Recomendación` / `Recomendaciones` / `Rec`).

### 4.5 Higiene del repositorio Frontend
- Mantener `src/components/ui/` exclusivo para primitivos reutilizables; ubicar componentes de negocio en carpetas por dominio (`components/auth/`, `components/personal/`, `components/poa/`, `components/subactividades/`).
- Evitar hardcodear IPs locales en `next.config.ts` (leer `ALLOWED_DEV_ORIGINS` desde variables de entorno) y usar `export default nextConfig`.

### 4.6 Autenticación Real (`HttpOnly`), Single-Flight Refresh y Protección de Rutas
- **Prohibido almacenar tokens en `localStorage` o `sessionStorage`:** Toda sesión real viaja por cookies `HttpOnly` (`withCredentials: true` en `src/services/api.ts`) más el header `X-Requested-With: Silverback` en mutaciones (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Fuente única de verdad:** `auth.store.ts` hidrata la sesión mediante `GET /api/v1/auth/me` y sincroniza `layout.store.ts`. Los valores `MOCK_SESSION`, `USUARIOS_MOCK_POR_DEFECTO` y los headers `x-mock-*` quedan permanentemente eliminados.
- **Cola *single-flight* en `401`:** Si múltiples peticiones paralelas reciben `401`, el interceptor de `api.ts` ejecuta una única promesa compartida `POST /auth/refresh` para no disparar falsos positivos de detección de reuso. Si falla, limpia todos los stores operativos y redirige a `/login?reason=session_expired`.
- **Protección server-side y limpieza de tokens en URL:** `src/middleware.ts` valida presencia de cookies (`sb_access_token` o `sb_refresh_token`) en rutas privadas antes de renderizar. Las páginas `/invitacion` y `/restablecer-password` leen `?token=` a estado de React al montar y ejecutan inmediatamente `window.history.replaceState` para sacar el secreto del historial del navegador.
- **Modo Contract-First contra Stoplight Prism (`:4010`):** Solo cuando `NODE_ENV === 'development' && NEXT_PUBLIC_USE_MOCK_API === 'true'` en `.env.local`, `middleware.ts` delega el check al cliente y `api.ts` adjunta `Authorization: Bearer prism-mock-token` (+ `Prefer: example=...` opcional).
- **Roles unificados (`src/types/roles.ts`):** `CONTRALOR_GENERAL | JEFA | CONTRALOR | AUDITOR` (se elimina `ADMIN`).

---

## 5. Integración con SeaweedFS/S3 y Stoplight Prism

### Subidas directas (Contralor) y Previsualización/Descarga (Contralor y Jefa)
- **Subida (`PUT` a Pre-Signed URL):** Usar `axios.put(uploadUrl, file, { headers: { 'Content-Type': file.type }, onUploadProgress })` enviando el objeto `File` crudo (nunca `FormData`) y manejando múltiples archivos con `Promise.allSettled`.
- **Previsualización (`?modo=inline`) vs. Descarga (`?modo=attachment`):** Usar el helper `src/lib/evidencias-helper.ts` para ambos roles (`inline` para PDFs en nueva pestaña sin bloqueo de pop-up; `attachment` para descargas directas).

### Cambio sin fricciones entre Prism (`:4010`) y NestJS (`:3000`)
- En desarrollo paralelo con Mock Server, configurar temporalmente en `frontend/.env.local`:
  ```env
  NEXT_PUBLIC_API_URL=http://localhost:4010/api/v1
  NEXT_PUBLIC_USE_MOCK_API=true
  ```
- Al integrar contra NestJS real (`:3000`), eliminar o poner `NEXT_PUBLIC_USE_MOCK_API=false` y apuntar `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`.

---

## 6. Checklist de Calidad para PRs de Frontend

Antes de abrir un PR hacia `develop`:
1. `npm --prefix frontend run lint` sin errores ni warnings de hooks/React 19.
2. `npm --prefix frontend run build` compila limpio en modo standalone.
3. Ningún componente en `src/components/**` importa Axios ni llama directamente a `services/`.
4. Cero tokens en `localStorage`, cero `MOCK_SESSION` / `x-mock-*` y cero usos nuevos de `any`.
5. Fechas renderizadas en formato `DD/MM/AAAA` (`GMT-6`) y manejo explícito de centros vacantes (`contralor: null` → `"Sin asignar"`).