'use client';

import { useParams } from 'next/navigation';
import { ContenedorSupervisionSubactividad } from '@/components/subactividades/supervision';

export default function SupervisionSubactividadJefaPage() {
  const { subActividadId } = useParams<{ subActividadId: string }>();

  return <ContenedorSupervisionSubactividad subActividadId={subActividadId} />;
}