import 'dotenv/config';
import { EstadoUsuario, PrismaClient, RolUsuario } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

async function main(): Promise<void> {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const name =
    process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Contraloría General UdeG';

  if (!email || !password) {
    throw new Error(
      'Faltan variables obligatorias: BOOTSTRAP_ADMIN_EMAIL y BOOTSTRAP_ADMIN_PASSWORD.',
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.usuario.upsert({
    where: { correo: email },
    update: {
      nombre_completo: name,
      rol: RolUsuario.CONTRALOR_GENERAL,
      estado: EstadoUsuario.ACTIVO,
    },
    create: {
      correo: email,
      nombre_completo: name,
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR_GENERAL,
      estado: EstadoUsuario.ACTIVO,
    },
    select: { id: true, correo: true, rol: true },
  });

  console.log(`Bootstrap OK — CONTRALOR_GENERAL garantizado: ${admin.correo} (${admin.id})`);

  // =========================================================================
  // CENTROS UNIVERSITARIOS REALES UdeG (Idempotente con upsert por clave)
  // Descomentar y completar con la lista oficial antes de ejecutar en prod.
  // =========================================================================
  // const centrosOficiales: Array<{ clave: string; nombre: string }> = [
  //   { clave: 'CUCEI', nombre: 'Centro Universitario de Ciencias Exactas e Ingenierías' },
  //   { clave: 'CUCEA', nombre: 'Centro Universitario de Ciencias Económico Administrativas' },
  // ];
  // for (const centro of centrosOficiales) {
  //   await prisma.centroUniversitario.upsert({
  //     where: { clave: centro.clave },
  //     update: { nombre: centro.nombre },
  //     create: { clave: centro.clave, nombre: centro.nombre, activo: true },
  //   });
  // }

  // =========================================================================
  // BANCO INICIAL DE ACTIVIDADES / SUBACTIVIDADES (Idempotente por título)
  // Descomentar y completar con las plantillas oficiales antes de prod.
  // =========================================================================
  // const bancoInicial: Array<{
  //   titulo: string;
  //   justificacion_plantilla?: string;
  //   objetivo_gen_plantilla?: string;
  //   sub_actividades: Array<{ descripcion: string; tipo_sugerido: TipoActividad }>;
  // }> = [];
  // for (const item of bancoInicial) {
  //   const existente = await prisma.bancoActividad.findFirst({
  //     where: { titulo: item.titulo },
  //     select: { id: true },
  //   });
  //   const bancoAct = existente
  //     ? existente
  //     : await prisma.bancoActividad.create({
  //         data: {
  //           titulo: item.titulo,
  //           justificacion_plantilla: item.justificacion_plantilla ?? null,
  //           objetivo_gen_plantilla: item.objetivo_gen_plantilla ?? null,
  //         },
  //         select: { id: true },
  //       });
  //   for (const sub of item.sub_actividades) {
  //     const subExistente = await prisma.bancoSubActividad.findFirst({
  //       where: {
  //         banco_actividad_id: bancoAct.id,
  //         descripcion: sub.descripcion,
  //       },
  //       select: { id: true },
  //     });
  //     if (!subExistente) {
  //       await prisma.bancoSubActividad.create({
  //         data: {
  //           banco_actividad_id: bancoAct.id,
  //           descripcion: sub.descripcion,
  //           tipo_sugerido: sub.tipo_sugerido,
  //         },
  //       });
  //     }
  //   }
  // }
}

void main()
  .catch((error: unknown) => {
    console.error('Error en bootstrap:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
