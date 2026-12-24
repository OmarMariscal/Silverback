-- =============================================================================
-- Sprint 04: Autenticación HttpOnly, Invitaciones y Gobernanza por Centro
-- Orden estricto: EXPAND -> BACKFILL -> CONSTRAIN -> CONTRACT
-- =============================================================================

-- =============================================================================
-- 1. EXPAND
-- =============================================================================

-- Renombre no destructivo del rol ADMIN -> CONTRALOR_GENERAL
ALTER TYPE "RolUsuario" RENAME VALUE 'ADMIN' TO 'CONTRALOR_GENERAL';

-- CreateEnum
CREATE TYPE "EstadoUsuario" AS ENUM ('ACTIVO', 'INACTIVO');

-- CreateEnum
CREATE TYPE "EstadoInvitacion" AS ENUM ('PENDIENTE', 'ACEPTADA', 'REVOCADA', 'EXPIRADA');

-- CreateEnum
CREATE TYPE "TipoEventoSeguridad" AS ENUM (
  'LOGIN_EXITOSO',
  'LOGIN_FALLIDO',
  'CUENTA_BLOQUEADA',
  'LOGOUT',
  'LOGOUT_GLOBAL',
  'REFRESH_REUSO_DETECTADO',
  'PASSWORD_CAMBIADO',
  'RECUPERACION_SOLICITADA',
  'RECUPERACION_COMPLETADA',
  'INVITACION_ENVIADA',
  'INVITACION_REENVIADA',
  'INVITACION_REVOCADA',
  'INVITACION_ACEPTADA',
  'USUARIO_TRASLADADO',
  'CONTRALORES_INTERCAMBIADOS',
  'USUARIO_INHABILITADO',
  'USUARIO_REACTIVADO',
  'CENTRO_CREADO',
  'CENTRO_JEFA_ASIGNADA'
);

-- Columnas aditivas (nullable o con DEFAULT) en tablas existentes
ALTER TABLE "CentroUniversitario"
  ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "jefa_id" TEXT;

ALTER TABLE "Usuario"
  ADD COLUMN "estado" "EstadoUsuario" NOT NULL DEFAULT 'ACTIVO',
  ADD COLUMN "token_version" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "bloqueado_hasta" TIMESTAMPTZ,
  ADD COLUMN "ultimo_acceso" TIMESTAMPTZ,
  ADD COLUMN "fecha_creacion" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "fecha_baja" TIMESTAMPTZ,
  ADD COLUMN "motivo_baja" TEXT,
  ADD COLUMN "dado_de_baja_por_id" TEXT;

ALTER TABLE "Auditor"
  ADD COLUMN "centro_id" TEXT;

ALTER TABLE "EntregaSubActividad"
  ADD COLUMN "enviado_por_usuario_id" TEXT;

-- Nuevas tablas del Bloque 5
CREATE TABLE "SesionUsuario" (
  "id" TEXT NOT NULL,
  "usuario_id" TEXT NOT NULL,
  "familia_id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "recordar_dispositivo" BOOLEAN NOT NULL DEFAULT false,
  "user_agent" TEXT,
  "ip_origen" TEXT,
  "expira_en" TIMESTAMPTZ NOT NULL,
  "revocado_en" TIMESTAMPTZ,
  "reemplazado_por_id" TEXT,
  "fecha_creacion" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SesionUsuario_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InvitacionUsuario" (
  "id" TEXT NOT NULL,
  "correo" TEXT NOT NULL,
  "nombre_completo" TEXT NOT NULL,
  "rol" "RolUsuario" NOT NULL,
  "centro_id" TEXT,
  "estado" "EstadoInvitacion" NOT NULL DEFAULT 'PENDIENTE',
  "token_hash" TEXT NOT NULL,
  "expira_en" TIMESTAMPTZ NOT NULL,
  "invitado_por_usuario_id" TEXT NOT NULL,
  "usuario_creado_id" TEXT,
  "fecha_creacion" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "fecha_aceptacion" TIMESTAMPTZ,
  "fecha_revocacion" TIMESTAMPTZ,

  CONSTRAINT "InvitacionUsuario_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TokenRecuperacion" (
  "id" TEXT NOT NULL,
  "usuario_id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expira_en" TIMESTAMPTZ NOT NULL,
  "usado_en" TIMESTAMPTZ,
  "solicitado_por_usuario_id" TEXT,
  "fecha_creacion" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "TokenRecuperacion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HistorialAsignacionCentro" (
  "id" TEXT NOT NULL,
  "usuario_id" TEXT NOT NULL,
  "centro_id" TEXT NOT NULL,
  "rol" "RolUsuario" NOT NULL,
  "fecha_inicio" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "fecha_fin" TIMESTAMPTZ,
  "motivo" TEXT,
  "asignado_por_usuario_id" TEXT,

  CONSTRAINT "HistorialAsignacionCentro_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BitacoraSeguridad" (
  "id" TEXT NOT NULL,
  "evento" "TipoEventoSeguridad" NOT NULL,
  "actor_usuario_id" TEXT,
  "objetivo_usuario_id" TEXT,
  "centro_id" TEXT,
  "ip_origen" TEXT,
  "user_agent" TEXT,
  "detalles" JSONB,
  "fecha_evento" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "BitacoraSeguridad_pkey" PRIMARY KEY ("id")
);

-- =============================================================================
-- 2. BACKFILL (determinista; seguro en BD vacía y BD Sprint 3)
-- =============================================================================

-- Validaciones fail-fast antes de normalizar correos y aplicar unicidad
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Usuario"
    GROUP BY LOWER(TRIM("correo"))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Migración abortada: existen correos duplicados en "Usuario" al normalizar con LOWER(TRIM(correo)).';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "Contralor"
    GROUP BY "centro_id"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Migración abortada: existen múltiples registros de "Contralor" asignados al mismo centro_id.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "Poa"
    GROUP BY "centro_id", "anio_fiscal"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Migración abortada: existen múltiples registros de "Poa" para el mismo (centro_id, anio_fiscal).';
  END IF;
END $$;

-- Normalizar correos existentes
UPDATE "Usuario"
SET "correo" = LOWER(TRIM("correo"))
WHERE "correo" <> LOWER(TRIM("correo"));

-- Mover jurisdicción de Jefatura desde Contralor hacia CentroUniversitario
UPDATE "CentroUniversitario" cu
SET "jefa_id" = c."jefa_id"
FROM "Contralor" c
WHERE c."centro_id" = cu."id"
  AND cu."jefa_id" IS NULL;

-- Migrar pertenencia de Auditor desde Contralor hacia CentroUniversitario
UPDATE "Auditor" a
SET "centro_id" = c."centro_id"
FROM "Contralor" c
WHERE a."contralor_id" = c."id"
  AND a."centro_id" IS NULL;

-- Poblar autoría histórica de entregas desde el contralor dueño del POA
UPDATE "EntregaSubActividad" e
SET "enviado_por_usuario_id" = c."usuario_id"
FROM "SubActividad" sa
JOIN "Actividad" act ON act."id" = sa."actividad_id"
JOIN "Poa" p ON p."id" = act."poa_id"
JOIN "Contralor" c ON c."id" = p."contralor_id"
WHERE e."sub_actividad_id" = sa."id"
  AND e."enviado_por_usuario_id" IS NULL;

-- Poblar historial inicial abierto para cada Contralor existente
INSERT INTO "HistorialAsignacionCentro" (
  "id",
  "usuario_id",
  "centro_id",
  "rol",
  "fecha_inicio",
  "fecha_fin",
  "motivo",
  "asignado_por_usuario_id"
)
SELECT
  gen_random_uuid()::text,
  c."usuario_id",
  c."centro_id",
  'CONTRALOR'::"RolUsuario",
  CURRENT_TIMESTAMP,
  NULL,
  'Asignación inicial migrada',
  NULL
FROM "Contralor" c
WHERE c."centro_id" IS NOT NULL;

-- Poblar historial inicial abierto para cada Auditor existente
INSERT INTO "HistorialAsignacionCentro" (
  "id",
  "usuario_id",
  "centro_id",
  "rol",
  "fecha_inicio",
  "fecha_fin",
  "motivo",
  "asignado_por_usuario_id"
)
SELECT
  gen_random_uuid()::text,
  a."usuario_id",
  a."centro_id",
  'AUDITOR'::"RolUsuario",
  CURRENT_TIMESTAMP,
  NULL,
  'Asignación inicial migrada',
  NULL
FROM "Auditor" a
WHERE a."centro_id" IS NOT NULL;

-- =============================================================================
-- 3. CONSTRAIN
-- =============================================================================

-- Ajustar nullabilidad y tipo timestamptz en tablas existentes
ALTER TABLE "Contralor"
  ALTER COLUMN "centro_id" DROP NOT NULL;

ALTER TABLE "Poa"
  ALTER COLUMN "contralor_id" DROP NOT NULL,
  ALTER COLUMN "fecha_aprobado" SET DATA TYPE TIMESTAMPTZ USING "fecha_aprobado" AT TIME ZONE 'UTC';

-- Reemplazar unicidad de Poa (contralor_id, anio_fiscal) -> (centro_id, anio_fiscal)
DROP INDEX "Poa_contralor_id_anio_fiscal_key";
CREATE UNIQUE INDEX "Poa_centro_id_anio_fiscal_key" ON "Poa"("centro_id", "anio_fiscal");
CREATE INDEX "Poa_centro_id_idx" ON "Poa"("centro_id");

-- Garantizar máximo 1 Contralor Titular activo por Centro (permite múltiples NULL)
CREATE UNIQUE INDEX "Contralor_centro_id_key" ON "Contralor"("centro_id");

-- Índices en tablas existentes
CREATE INDEX "CentroUniversitario_jefa_id_idx" ON "CentroUniversitario"("jefa_id");
CREATE INDEX "Usuario_rol_estado_idx" ON "Usuario"("rol", "estado");
CREATE INDEX "Auditor_centro_id_idx" ON "Auditor"("centro_id");
CREATE INDEX "EntregaSubActividad_enviado_por_usuario_id_idx" ON "EntregaSubActividad"("enviado_por_usuario_id");

-- Índices y unicidades en tablas nuevas
CREATE UNIQUE INDEX "SesionUsuario_token_hash_key" ON "SesionUsuario"("token_hash");
CREATE INDEX "SesionUsuario_usuario_id_revocado_en_idx" ON "SesionUsuario"("usuario_id", "revocado_en");
CREATE INDEX "SesionUsuario_familia_id_idx" ON "SesionUsuario"("familia_id");
CREATE INDEX "SesionUsuario_expira_en_idx" ON "SesionUsuario"("expira_en");

CREATE UNIQUE INDEX "InvitacionUsuario_token_hash_key" ON "InvitacionUsuario"("token_hash");
CREATE UNIQUE INDEX "InvitacionUsuario_usuario_creado_id_key" ON "InvitacionUsuario"("usuario_creado_id");
CREATE INDEX "InvitacionUsuario_correo_estado_idx" ON "InvitacionUsuario"("correo", "estado");
CREATE INDEX "InvitacionUsuario_centro_id_estado_idx" ON "InvitacionUsuario"("centro_id", "estado");
CREATE INDEX "InvitacionUsuario_expira_en_idx" ON "InvitacionUsuario"("expira_en");

-- Índice único parcial: máximo 1 invitación PENDIENTE por correo
CREATE UNIQUE INDEX "invitacion_correo_pendiente_uniq"
  ON "InvitacionUsuario" ("correo")
  WHERE "estado" = 'PENDIENTE';

CREATE UNIQUE INDEX "TokenRecuperacion_token_hash_key" ON "TokenRecuperacion"("token_hash");
CREATE INDEX "TokenRecuperacion_usuario_id_usado_en_idx" ON "TokenRecuperacion"("usuario_id", "usado_en");
CREATE INDEX "TokenRecuperacion_expira_en_idx" ON "TokenRecuperacion"("expira_en");

CREATE INDEX "HistorialAsignacionCentro_usuario_id_fecha_fin_idx" ON "HistorialAsignacionCentro"("usuario_id", "fecha_fin");
CREATE INDEX "HistorialAsignacionCentro_centro_id_fecha_fin_idx" ON "HistorialAsignacionCentro"("centro_id", "fecha_fin");

CREATE INDEX "BitacoraSeguridad_evento_fecha_evento_idx" ON "BitacoraSeguridad"("evento", "fecha_evento");
CREATE INDEX "BitacoraSeguridad_actor_usuario_id_idx" ON "BitacoraSeguridad"("actor_usuario_id");
CREATE INDEX "BitacoraSeguridad_objetivo_usuario_id_idx" ON "BitacoraSeguridad"("objetivo_usuario_id");

-- Ajustar FKs existentes que pasaron a opcionales (ON DELETE SET NULL, default Prisma)
ALTER TABLE "Contralor" DROP CONSTRAINT "Contralor_centro_id_fkey";
ALTER TABLE "Contralor"
  ADD CONSTRAINT "Contralor_centro_id_fkey"
  FOREIGN KEY ("centro_id") REFERENCES "CentroUniversitario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Poa" DROP CONSTRAINT "Poa_contralor_id_fkey";
ALTER TABLE "Poa"
  ADD CONSTRAINT "Poa_contralor_id_fkey"
  FOREIGN KEY ("contralor_id") REFERENCES "Contralor"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Nuevas Foreign Keys
ALTER TABLE "CentroUniversitario"
  ADD CONSTRAINT "CentroUniversitario_jefa_id_fkey"
  FOREIGN KEY ("jefa_id") REFERENCES "Jefa"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Usuario"
  ADD CONSTRAINT "Usuario_dado_de_baja_por_id_fkey"
  FOREIGN KEY ("dado_de_baja_por_id") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Auditor"
  ADD CONSTRAINT "Auditor_centro_id_fkey"
  FOREIGN KEY ("centro_id") REFERENCES "CentroUniversitario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "EntregaSubActividad"
  ADD CONSTRAINT "EntregaSubActividad_enviado_por_usuario_id_fkey"
  FOREIGN KEY ("enviado_por_usuario_id") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "SesionUsuario"
  ADD CONSTRAINT "SesionUsuario_usuario_id_fkey"
  FOREIGN KEY ("usuario_id") REFERENCES "Usuario"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "InvitacionUsuario"
  ADD CONSTRAINT "InvitacionUsuario_centro_id_fkey"
  FOREIGN KEY ("centro_id") REFERENCES "CentroUniversitario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "InvitacionUsuario"
  ADD CONSTRAINT "InvitacionUsuario_invitado_por_usuario_id_fkey"
  FOREIGN KEY ("invitado_por_usuario_id") REFERENCES "Usuario"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InvitacionUsuario"
  ADD CONSTRAINT "InvitacionUsuario_usuario_creado_id_fkey"
  FOREIGN KEY ("usuario_creado_id") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TokenRecuperacion"
  ADD CONSTRAINT "TokenRecuperacion_usuario_id_fkey"
  FOREIGN KEY ("usuario_id") REFERENCES "Usuario"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TokenRecuperacion"
  ADD CONSTRAINT "TokenRecuperacion_solicitado_por_usuario_id_fkey"
  FOREIGN KEY ("solicitado_por_usuario_id") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "HistorialAsignacionCentro"
  ADD CONSTRAINT "HistorialAsignacionCentro_usuario_id_fkey"
  FOREIGN KEY ("usuario_id") REFERENCES "Usuario"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "HistorialAsignacionCentro"
  ADD CONSTRAINT "HistorialAsignacionCentro_centro_id_fkey"
  FOREIGN KEY ("centro_id") REFERENCES "CentroUniversitario"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "HistorialAsignacionCentro"
  ADD CONSTRAINT "HistorialAsignacionCentro_asignado_por_usuario_id_fkey"
  FOREIGN KEY ("asignado_por_usuario_id") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "BitacoraSeguridad"
  ADD CONSTRAINT "BitacoraSeguridad_actor_usuario_id_fkey"
  FOREIGN KEY ("actor_usuario_id") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "BitacoraSeguridad"
  ADD CONSTRAINT "BitacoraSeguridad_objetivo_usuario_id_fkey"
  FOREIGN KEY ("objetivo_usuario_id") REFERENCES "Usuario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "BitacoraSeguridad"
  ADD CONSTRAINT "BitacoraSeguridad_centro_id_fkey"
  FOREIGN KEY ("centro_id") REFERENCES "CentroUniversitario"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- =============================================================================
-- 4. CONTRACT (retiro de columnas y constraints legadas)
-- =============================================================================

ALTER TABLE "Contralor" DROP CONSTRAINT "Contralor_jefa_id_fkey";
ALTER TABLE "Contralor" DROP COLUMN "jefa_id";

ALTER TABLE "Auditor" DROP CONSTRAINT "Auditor_contralor_id_fkey";
ALTER TABLE "Auditor" DROP COLUMN "contralor_id";
