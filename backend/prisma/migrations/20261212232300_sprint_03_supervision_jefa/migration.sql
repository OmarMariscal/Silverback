-- AlterTable
ALTER TABLE "EntregaSubActividad" ADD COLUMN     "autorizada_con_pendientes" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "comentario_dictamen" TEXT,
ADD COLUMN     "dictaminado_por_usuario_id" TEXT;

-- AlterTable
ALTER TABLE "Observacion" ADD COLUMN     "version_origen" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "version_solventada" INTEGER,
ALTER COLUMN "estado_solvencia" SET DEFAULT 'NO_SOLVENTADA';

-- CreateIndex
CREATE INDEX "EntregaSubActividad_dictaminado_por_usuario_id_idx" ON "EntregaSubActividad"("dictaminado_por_usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "Observacion_entrega_id_numero_secuencia_key" ON "Observacion"("entrega_id", "numero_secuencia");

-- AddForeignKey
ALTER TABLE "EntregaSubActividad" ADD CONSTRAINT "EntregaSubActividad_dictaminado_por_usuario_id_fkey" FOREIGN KEY ("dictaminado_por_usuario_id") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
