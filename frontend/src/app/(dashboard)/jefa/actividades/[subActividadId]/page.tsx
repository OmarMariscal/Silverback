// frontend/src/app/(dashboard)/jefa/actividades/[subActividadId]/page.tsx
// Página contenedora de Supervisión y Dictamen de Subactividad (Rol JEFA — US_04, US_05, US_06).
// Unificada con ContenedorSupervisionSubactividad (FE-UI-01..03).

'use client';

import { useParams } from 'next/navigation';
import { ContenedorSupervisionSubactividad } from '@/components/subactividades/supervision';

export default function SupervisionSubactividadJefaPage() {
  const { subActividadId } = useParams<{ subActividadId: string }>();

  return <ContenedorSupervisionSubactividad subActividadId={subActividadId} />;
}
