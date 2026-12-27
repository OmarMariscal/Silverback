# 05 — Arquitectura Frontend (Next.js, Capa BFF/Adapters, Zustand y UI)

Este documento define la arquitectura actual del frontend de **Silverback**, la división de responsabilidades entre los dos perfiles de Frontend (**FE-BFF** y **FE-UI**), los patrones obligatorios de flujo de datos y las mejoras de escalabilidad que rigen a partir del **Sprint 3**.

---

## 1. Stack Técnico Verificado (`frontend/package.json`)

| Pieza | Tecnología / Versión | Uso en Silverback |
| :--- | :--- | :--- |
| **Framework** | Next.js `16.2.9` (App Router, `output: 'standalone'`) | Enrutamiento por rol, layouts compartidos y empaquetado optimizado para Docker. |
| **UI / Runtime** | React `19.2.4`, TypeScript `5.x` | Componentes funcionales estrictamente tipados. |
| **Estilos** | Tailwind CSS `4.x` (`@tailwindcss/postcss`) | Diseño responsivo y tokens visuales consistentes (paleta `slate` / `indigo` / `emerald` / `amber` / `red`). |
| **Estado Global** | Zustand `5.0.14` | Stores modulares por dominio funcional (`poa`, `poa-supervision`, `subactividades-entrega`, `actividades`, `dashboard`, `layout`). |
| **Cliente HTTP** | Axios `1.18.1` | Instancia centralizada en `src/services/api.ts` + subidas binarias `PUT` directas a S3/SeaweedFS con `onUploadProgress`. |
| **Linting** | ESLint `9.x` (`eslint-config-next/core-web-vitals` + `typescript`) | Control de calidad y reglas de hooks/React 19. |

---

## 2. Estructura de Carpetas y Fronteras de Equipo

Para habilitar trabajo 100 % en paralelo sin conflictos de *merge*, `frontend/src/` mantiene fronteras claras entre **FE-BFF** (contrato, servicios, adapters, stores y ensamblaje de páginas) y **FE-UI** (componentes visuales puros):

```text
frontend/src/
├── app/                              # [FE-BFF] App Router: Layouts y páginas contenedoras
│   ├── (auth)/login/page.tsx         # Pantalla de autenticación (Sprint 4)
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
│           └── actividades/
│               ├── page.tsx
│               └── [subActividadId]/page.tsx   # [NUEVO Sprint 3] Supervisión y dictamen
├── modules/
│   └── perfiles/                     # Shell de navegación y menús por rol (role-shell, role-menu)
├── components/                       # [FE-UI] Componentes visuales puros (reciben props tipadas)
│   ├── ui/                           # Primitivos reutilizables (botones, modales genéricos, estados de carga, buzón)
│   ├── poa/                          # Componentes de dominio POA y ejecución/histórico
│   └── supervision/                  # [NUEVO Sprint 3] Componentes de dictamen, salvedades y solo lectura
├── types/                            # [FE-BFF] Separación estricta de tipos API vs. UI
│   ├── generated/                    # [NUEVO Sprint 3] Tipos autogenerados vía `openapi-typescript`
│   ├── *-api.ts                      # DTOs crudos del backend (`snake_case`)
│   └── *-contratos.ts                # Contratos de Props limpias para FE-UI (`camelCase`)
├── services/                         # [FE-BFF] Capa de acceso HTTP y adaptación
│   ├── api.ts                        # Cliente Axios central (baseURL, interceptores, normalización de errores)
│   ├── *.service.ts                  # Llamadas HTTP puras contra `/api/v1` (o Prism `:4010`)
│   └── *.adapter.ts                  # Funciones puras de transformación DTO (`snake_case`) → UI (`camelCase`)
├── store/                            # [FE-BFF] Stores de Zustand por dominio
├── hooks/                            # [FE-BFF - NUEVO] Hooks conectores (store + `useMemo` con adapters)
└── lib/                              # [COMPARTIDO - NUEVO] Utilidades transversales (fechas GMT-6, etiquetas por tipo)
```

### Regla de Oro de Fronteras
- **Componentes en `src/components/**`:** Son **presentacionales (dumb)**. No importan Axios, no llaman a `services/*.service.ts` y no conocen detalles del backend (`snake_case`). Reciben datos y callbacks únicamente mediante interfaces definidas en `src/types/*-contratos.ts`.
- **Páginas en `src/app/**` y hooks en `src/hooks/**`:** Conectan el store de Zustand + adapters con los componentes visuales.
- **Convención de rutas por rol:** Toda nueva ruta operativa debe crearse bajo su rol explícito (`/contralor/...` o `/jefa/...`). Evitar crear nuevas vistas bajo la ruta genérica heredada `/[perfil]/...` (mantenerla solo por compatibilidad hasta consolidar rutas).

---

## 3. Flujo Unidireccional de Datos (Patrón Client-BFF + Adapter)

```text
Backend NestJS (:3000) o Stoplight Prism (:4010)
        │  JSON (snake_case, ISO 8601 UTC)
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

## 4. Mejoras Arquitectónicas Obligatorias (A partir del Sprint 3)

Tras auditar los stores y adapters existentes (`poa-supervision.store.ts`, `poa-supervision.adapter.ts` y estructura `frontend/src/`), se establecen **cinco mejoras estructurales** para blindar el rendimiento y la escalabilidad:

### 4.1 Evitar objetos/callbacks nuevos dentro de *computed getters* de Zustand
- **Problema detectado:** En `poa-supervision.store.ts`, los métodos `obtenerCentrosFiltradosUI()` y `obtenerInspectorPoaUI()` construyen arreglos, objetos y funciones flecha nuevas en cada invocación. En **React 19 + Zustand 5**, consumir un selector que devuelve referencias nuevas en cada render rompe `React.memo` y puede disparar advertencias o bucles de renderizado (`getSnapshot should be cached`).
- **Estándar nuevo:**
  - Los stores de Zustand almacenan **únicamente estado serializable y acciones estables**.
  - La transformación con `*.adapter.ts` se ejecuta en un **hook conector** (`src/hooks/use-supervision-subactividad.ts`) o en la página contenedora envuelto en **`useMemo`** sobre las piezas específicas de estado suscritas con selectores atómicos (`useStore((s) => s.vistaRaw)`).

### 4.2 Tipos Contract-First desde OpenAPI (`openapi-typescript`)
- **Problema detectado:** Escribir manualmente `*-api.ts` provoca defensas duplicadas en adapters (ej. verificar `AUTORIZADO` vs. `AUTORIZADA` o `dto.contralor || dto.contralor_actual?.nombre_completo`).
- **Estándar nuevo:** En cada sprint SDD, FE-BFF genera los tipos base directo desde el contrato YAML:
  ```bash
  npx openapi-typescript ../docs/sprints/03-supervision-jefa/openapi.yaml -o src/types/generated/supervision-jefa.d.ts
  ```
  Los archivos `src/types/*-api.ts` re-exportan alias limpios desde `src/types/generated/` para que cualquier desviación del contrato falle en tiempo de compilación (`tsc`).

### 4.3 Normalización centralizada de errores HTTP (`400`, `403`, `409`)
- **Problema detectado:** Los `catch` en stores descartan la estructura real de `DominioExceptionFilter`, perdiendo `statusCode`, `violationCode` y `detalles`.
- **Estándar nuevo:** Centralizar en `src/services/api.ts` un parser `extraerErrorApi(error): ApiErrorNormalizado`:
  ```ts
  export interface ApiErrorNormalizado {
    statusCode: number;
    message: string;
    violationCode?: string;
    detalles?: Record<string, unknown>;
  }
  ```
  Esto permite reaccionar determinísticamente en los stores:
  - `409` + `CONFIRMACION_SALVEDADES_REQUERIDA` → abrir el **Modal de Cierre con Salvedades** mostrando el conteo real.
  - `409` + `CONFLICTO_CONCURRENCIA` → notificar que la entrega ya fue dictaminada y recargar la vista en solo lectura.
  - `403` + `ACCESO_DENEGADO` → mostrar aviso de falta de jurisdicción (Multi-Jefa / Multi-Centro) y retornar al listado.

### 4.4 Utilidad única de fechas (`DD/MM/AAAA` + `GMT-6`) y diccionario semántico
- **Problema detectado:** Cada adapter implementaba su propio formateador usando la zona horaria local del navegador (`getDate()` / `getHours()`) y formatos mixtos (`10 Ago 2026`), apartándose del requisito oficial `DD/MM/AAAA` en `GMT-6`.
- **Estándar nuevo:** Crear dos módulos compartidos en `src/lib/`:
  1. `src/lib/date-formatter.ts`: usa `Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', ... })` para producir `DD/MM/AAAA` y `DD/MM/AAAA, HH:mm hrs` de forma idéntica en cualquier máquina.
  2. `src/lib/terminologia-actividad.ts`: recibe `'AUDITORIA' | 'REVISION'` y devuelve el diccionario de etiquetas (`Observación` / `Observaciones` / `Obs` vs. `Recomendación` / `Recomendaciones` / `Rec`) para no hardcodear textos en ningún componente.

### 4.5 Higiene del repositorio Frontend
- Eliminar archivos de respaldo huérfanos dentro de `src/app/` (como `original.tsx` en rutas de subactividades) para no generar rutas o artefactos no deseados en Next.js.
- Mantener `src/components/ui/` exclusivo para primitivos reutilizables; ubicar componentes de negocio en carpetas por dominio (`components/poa/`, `components/supervision/`).
- Evitar hardcodear IPs locales en `next.config.ts` (leer `ALLOWED_DEV_ORIGINS` desde variables de entorno si se necesita acceso por red local) y usar `export default nextConfig` en archivos `.ts`.

---

## 5. Integración con SeaweedFS/S3 y Stoplight Prism

### Subidas directas (Contralor) y Previsualización/Descarga (Contralor y Jefa)
- **Subida (`PUT` a Pre-Signed URL):** Usar `axios.put(uploadUrl, file, { headers: { 'Content-Type': file.type }, onUploadProgress })` enviando el objeto `File` crudo (nunca `FormData`) y manejando múltiples archivos con `Promise.allSettled`.
- **Previsualización (`?modo=inline`) vs. Descarga (`?modo=attachment`):**
  - Solicitar `GET .../link-descarga?modo=inline` cuando `permite_previsualizacion === true` (PDFs) y abrir la URL efímera en nueva pestaña (o visor modal) sin bloquear el pop-up del navegador.
  - Solicitar `GET .../link-descarga?modo=attachment` para descargas directas (Excel, Word, PowerPoint, ZIP o botón *Descargar*).

### Cambio sin fricciones entre Prism (`:4010`) y NestJS (`:3000`)
- La instancia de `src/services/api.ts` lee `NEXT_PUBLIC_API_URL` (por defecto `http://localhost:3000/api/v1`).
- Durante el desarrollo en paralelo con Mock Server, el desarrollador de Frontend configura temporalmente en `frontend/.env.local`:
  ```env
  NEXT_PUBLIC_API_URL=http://localhost:4010/api/v1
  ```
- Opcionalmente en modo desarrollo puede inyectar el header `Prefer: example=<nombre>` para probar cada estado (`auditoria_en_revision_v3`, `revision_en_revision_v1`, `concluida_con_salvedades`, `code=409`) sin modificar el código de producción.

---

## 6. Checklist de Calidad para PRs de Frontend

Antes de abrir un PR hacia `develop`:
1. `npm --prefix frontend run lint` sin errores ni warnings de hooks/React 19.
2. `npm --prefix frontend run build` compila limpio en modo standalone.
3. Ningún componente en `src/components/**` importa Axios ni llama directamente a `services/`.
4. Cero usos nuevos de `any` en `types/`, `services/`, `store/` y `components/`.
5. Fechas renderizadas en formato `DD/MM/AAAA` (`GMT-6`) y etiquetas dinámicas probadas tanto para `AUDITORIA` como para `REVISION`.
