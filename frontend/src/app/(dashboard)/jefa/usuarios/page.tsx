'use client';

// frontend/src/app/(dashboard)/jefa/usuarios/page.tsx
// Página contenedora de Gestión de Usuarios y Centros (/jefa/usuarios — US_09, US_10, US_12).
// Conecta `useGestionPersonal()` con una vista funcional transitoria lista para sustituirse en
// una línea por `<ContenedorGestionPersonal {...viewModel} />` cuando FE-UI-04 y FE-UI-05 se fusionen.

import { useState, type FormEvent } from 'react';
import { useGestionPersonal } from '@/hooks/use-gestion-personal';
import type {
  ModalAsignarCentroProps,
  ModalConfirmacionAccionProps,
  ModalGestionarPlantelProps,
  ModalHistorialAdscripcionesProps,
  ModalInhabilitarUsuarioProps,
  ModalIntercambioContraloresProps,
  ModalInvitarUsuarioProps,
  ModalReactivarUsuarioProps,
  RolPersonalOperativoUI,
} from '@/types/personal-contratos';

function ModalInvitarTransitorio({ props }: { props: ModalInvitarUsuarioProps }) {
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [correo, setCorreo] = useState('');
  const [rol, setRol] = useState<RolPersonalOperativoUI>(props.rolInicial);
  const [centroId, setCentroId] = useState<string>(props.centroInicialId ?? '');

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void props.onConfirmar({
      nombreCompleto,
      correo,
      rol,
      centroId: centroId || null,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCerrar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-7 py-5">
          <div>
            <h2 className="text-lg font-black text-[#15274D]">Invitar nuevo usuario</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Se enviará un enlace de activación válido por 72 horas.
            </p>
          </div>
          <button
            type="button"
            onClick={props.onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <form className="space-y-4 p-7" onSubmit={onSubmit}>
          {props.error && (
            <div
              role="alert"
              className={`space-y-2 rounded-xl border p-3.5 text-xs ${
                props.error.tipo === 'usuario_inactivo' ||
                props.error.tipo === 'invitacion_pendiente'
                  ? 'border-amber-300 bg-amber-50 text-amber-950'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <p className="font-bold">{props.error.mensaje}</p>
              {props.error.tipo === 'usuario_inactivo' &&
                props.error.usuarioInactivo && (
                  <button
                    type="button"
                    onClick={() => {
                      if (props.error?.usuarioInactivo) {
                        props.onIrAReactivar(props.error.usuarioInactivo);
                      }
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                  >
                    Ir a Reactivar Cuenta
                  </button>
                )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Nombre completo *
            </label>
            <input
              type="text"
              required
              minLength={3}
              disabled={props.estaEnviando}
              value={nombreCompleto}
              onChange={(e) => setNombreCompleto(e.target.value)}
              placeholder="Ej. Mtra. Laura Méndez Ruiz"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Correo institucional *
            </label>
            <input
              type="email"
              required
              disabled={props.estaEnviando}
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="usuario@academicos.udg.mx"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Rol *
              </label>
              <select
                value={rol}
                disabled={props.estaEnviando}
                onChange={(e) => {
                  const nuevoRol = e.target.value as RolPersonalOperativoUI;
                  setRol(nuevoRol);
                  if (nuevoRol === 'CONTRALOR') {
                    const actual = props.centrosDisponibles.find(
                      (c) => c.centroId === centroId,
                    );
                    if (actual?.estaOcupado) setCentroId('');
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="CONTRALOR">Contralor Titular</option>
                <option value="AUDITOR">Auditor Auxiliar</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Centro Universitario
              </label>
              <select
                value={centroId}
                disabled={props.estaEnviando}
                onChange={(e) => setCentroId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Sin centro asignado</option>
                {props.centrosDisponibles.map((c) => {
                  const bloqueado = rol === 'CONTRALOR' && c.estaOcupado;
                  return (
                    <option
                      key={c.centroId}
                      value={c.centroId}
                      disabled={bloqueado}
                    >
                      {bloqueado
                        ? `${c.clave} (Ocupado — usar intercambio)`
                        : c.estaOcupado
                          ? c.clave
                          : `${c.clave} (Vacante)`}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={props.onCerrar}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={props.estaEnviando}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700 disabled:opacity-60"
            >
              {props.estaEnviando ? 'Enviando...' : 'Enviar invitación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalAsignarTransitorio({ props }: { props: ModalAsignarCentroProps }) {
  const [usuarioSeleccionadoId, setUsuarioSeleccionadoId] = useState(
    () => props.usuariosDisponibles[0]?.usuarioId ?? '',
  );
  const [centroDestinoId, setCentroDestinoId] = useState<string>(() => {
    if (props.modo === 'centro-fijo') return props.centroFijo?.id ?? '';
    const primerDisponible = props.centrosDisponibles.find(
      (c) =>
        c.centroId !== props.usuarioFijo?.centroActualId &&
        !(props.rolObjetivo === 'CONTRALOR' && c.estaOcupado),
    );
    return primerDisponible?.centroId ?? '';
  });
  const [motivo, setMotivo] = useState('');

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const usuarioId =
      props.modo === 'centro-fijo'
        ? usuarioSeleccionadoId
        : (props.usuarioFijo?.usuarioId ?? '');
    const centroId =
      props.modo === 'centro-fijo'
        ? (props.centroFijo?.id ?? null)
        : centroDestinoId || null;

    if (!usuarioId) return;
    void props.onConfirmar({ usuarioId, centroId, motivo });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCerrar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-7 py-5">
          <div>
            <h2 className="text-lg font-black text-[#15274D]">
              {props.modo === 'centro-fijo'
                ? `Asignar ${props.rolObjetivo === 'CONTRALOR' ? 'Contralor' : 'Auditor'} a ${props.centroFijo?.clave ?? ''}`
                : 'Asignar / Trasladar Centro Universitario'}
            </h2>
          </div>
          <button
            type="button"
            onClick={props.onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <form className="space-y-4 p-7" onSubmit={onSubmit}>
          {props.errorMensaje && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-bold text-red-900"
            >
              {props.errorMensaje}
            </div>
          )}

          {props.modo === 'centro-fijo' ? (
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Seleccionar usuario *
              </label>
              <select
                required
                value={usuarioSeleccionadoId}
                onChange={(e) => setUsuarioSeleccionadoId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
              >
                {props.usuariosDisponibles.length === 0 && (
                  <option value="">No hay usuarios disponibles</option>
                )}
                {props.usuariosDisponibles.map((u) => (
                  <option key={u.usuarioId} value={u.usuarioId}>
                    {u.centroOrigenClave
                      ? `${u.nombreCompleto} (Trasladar desde ${u.centroOrigenClave})`
                      : `${u.nombreCompleto} (Disponible · Sin centro)`}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-4">
              {props.usuarioFijo && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <p className="text-sm font-bold text-slate-800">
                    {props.usuarioFijo.nombreCompleto}
                  </p>
                  <p className="text-slate-500">{props.usuarioFijo.correo}</p>
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Centro Universitario destino
                </label>
                <select
                  value={centroDestinoId}
                  onChange={(e) => setCentroDestinoId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  {props.centrosDisponibles
                    .filter((c) => c.centroId !== props.usuarioFijo?.centroActualId)
                    .map((c) => {
                      const ocupado =
                        props.rolObjetivo === 'CONTRALOR' && c.estaOcupado;
                      return (
                        <option
                          key={c.centroId}
                          value={c.centroId}
                          disabled={ocupado}
                        >
                          {ocupado
                            ? `${c.clave} (Ocupado — usar intercambio)`
                            : c.estaOcupado
                              ? c.clave
                              : `${c.clave} (Vacante)`}
                        </option>
                      );
                    })}
                  {props.usuarioFijo?.centroActualId && (
                    <option value="">Dejar sin centro asignado</option>
                  )}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Motivo del movimiento (opcional)
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Cobertura de vacante por rotación bienal"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={props.onCerrar}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={
                props.estaEnviando ||
                (props.modo === 'centro-fijo' && !usuarioSeleccionadoId)
              }
              className="rounded-xl bg-[#15274D] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700 disabled:opacity-50"
            >
              {props.estaEnviando ? 'Guardando...' : 'Confirmar movimiento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalPlantelTransitorio({ props }: { props: ModalGestionarPlantelProps }) {
  const centro = props.centro;
  if (!centro) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCerrar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-7 py-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#15274D] px-2.5 py-0.5 text-xs font-bold text-white">
                {centro.clave}
              </span>
              <h2 className="text-lg font-black text-[#15274D]">
                Gestión de Personal del Plantel
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{centro.nombre}</p>
          </div>
          <button
            type="button"
            onClick={props.onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto p-7">
          <div className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
              Contralor Titular Vigente
            </h3>
            {centro.contralorActual ? (
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {centro.contralorActual.nombreCompleto}
                  </p>
                  <p className="text-xs text-slate-500">
                    {centro.contralorActual.correo}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (centro.contralorActual) {
                        props.onVerHistorial(
                          centro.contralorActual.usuarioId,
                          centro.contralorActual.nombreCompleto,
                          centro.contralorActual.correo,
                        );
                      }
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600"
                  >
                    Historial
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (centro.contralorActual) {
                        props.onDejarContralorSinCentro(
                          centro.contralorActual.usuarioId,
                          centro.contralorActual.nombreCompleto,
                          centro.clave,
                        );
                      }
                    }}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-800"
                  >
                    Dejar sin centro
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (centro.contralorActual) {
                        props.onInhabilitarUsuario({
                          usuarioId: centro.contralorActual.usuarioId,
                          nombreCompleto: centro.contralorActual.nombreCompleto,
                          iniciales: centro.contralorActual.iniciales,
                          correo: centro.contralorActual.correo,
                          rol: 'CONTRALOR',
                          centroActualId: centro.id,
                          centroActualClave: centro.clave,
                        });
                      }
                    }}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Inhabilitar
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-bold text-amber-950">
                    Ranura de Contralor Titular vacante
                  </p>
                  <p className="text-xs text-amber-800">
                    Asigna un contralor existente o invita uno nuevo a {centro.clave}.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => props.onAsignarContralorExistente(centro.id)}
                    className="rounded-lg bg-[#15274D] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Asignar existente
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onInvitarContralor(centro.id)}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700"
                  >
                    + Invitar
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Auditores Adscritos ({centro.totalAuditores})
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => props.onAsignarAuditorExistente(centro.id)}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#15274D]"
                >
                  Asignar existente
                </button>
                <button
                  type="button"
                  onClick={() => props.onInvitarAuditor(centro.id)}
                  className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-600"
                >
                  + Invitar Auditor
                </button>
              </div>
            </div>

            {centro.auditores.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-400">
                No hay auditores adscritos a este plantel.
              </p>
            ) : (
              <div className="space-y-2.5">
                {centro.auditores.map((auditor) => (
                  <div
                    key={auditor.usuarioId}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-800">
                        {auditor.nombreCompleto}
                      </p>
                      <p className="text-xs text-slate-500">{auditor.correo}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          props.onVerHistorial(
                            auditor.usuarioId,
                            auditor.nombreCompleto,
                            auditor.correo,
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600"
                      >
                        Historial
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onTrasladarAuditor({
                            usuarioId: auditor.usuarioId,
                            nombreCompleto: auditor.nombreCompleto,
                            iniciales: auditor.iniciales,
                            correo: auditor.correo,
                            rol: 'AUDITOR',
                            centroActualId: centro.id,
                            centroActualClave: centro.clave,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-indigo-600"
                      >
                        Trasladar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onInhabilitarUsuario({
                            usuarioId: auditor.usuarioId,
                            nombreCompleto: auditor.nombreCompleto,
                            iniciales: auditor.iniciales,
                            correo: auditor.correo,
                            rol: 'AUDITOR',
                            centroActualId: centro.id,
                            centroActualClave: centro.clave,
                          })
                        }
                        className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-bold text-red-600"
                      >
                        Inhabilitar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-7 py-4">
          <button
            type="button"
            onClick={props.onCerrar}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-xs font-bold text-slate-700"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

function ModalIntercambioTransitorio({
  props,
}: {
  props: ModalIntercambioContraloresProps;
}) {
  const [contralorAId, setContralorAId] = useState(
    () => props.contralorAInicialId ?? props.opcionesContralores[0]?.usuarioId ?? '',
  );
  const [contralorBId, setContralorBId] = useState(() => {
    const aId =
      props.contralorAInicialId ?? props.opcionesContralores[0]?.usuarioId ?? '';
    return (
      props.opcionesContralores.find((o) => o.usuarioId !== aId)?.usuarioId ?? ''
    );
  });
  const [motivo, setMotivo] = useState('');

  const sonIguales = Boolean(contralorAId) && contralorAId === contralorBId;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!contralorAId || !contralorBId || sonIguales) return;
    void props.onConfirmar({
      contralorAUsuarioId: contralorAId,
      contralorBUsuarioId: contralorBId,
      motivo,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCerrar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-7 py-5">
          <div>
            <span className="mb-1 inline-block rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
              Rotación Bienal
            </span>
            <h2 className="text-lg font-black text-[#15274D]">
              Intercambio directo de Contralores (A ↔ B)
            </h2>
          </div>
          <button
            type="button"
            onClick={props.onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <form className="space-y-4 p-7" onSubmit={onSubmit}>
          {props.errorMensaje && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-900"
            >
              {props.errorMensaje}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500">
                Contralor A
              </label>
              <select
                value={contralorAId}
                onChange={(e) => setContralorAId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
              >
                {props.opcionesContralores.map((o) => (
                  <option key={o.usuarioId} value={o.usuarioId}>
                    {o.centroClave} — {o.nombreCompleto}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500">
                Contralor B
              </label>
              <select
                value={contralorBId}
                onChange={(e) => setContralorBId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
              >
                {props.opcionesContralores.map((o) => (
                  <option key={o.usuarioId} value={o.usuarioId}>
                    {o.centroClave} — {o.nombreCompleto}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {sonIguales && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-600"
            >
              Debes seleccionar dos contralores distintos para realizar el intercambio.
            </p>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">
              Motivo de la rotación (opcional)
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Rotación bienal ordinaria 2026–2028"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={props.onCerrar}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={sonIguales || props.estaEnviando}
              className="rounded-xl bg-[#15274D] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700 disabled:bg-slate-300"
            >
              {props.estaEnviando
                ? 'Intercambiando...'
                : 'Confirmar intercambio A ↔ B'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalInhabilitarTransitorio({
  props,
}: {
  props: ModalInhabilitarUsuarioProps;
}) {
  const [motivoBaja, setMotivoBaja] = useState('');
  const usuario = props.usuario;
  if (!usuario) return null;

  const minChars = props.minCaracteresMotivo ?? 10;
  const longitud = motivoBaja.trim().length;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (longitud < minChars) return;
    void props.onConfirmar({ usuarioId: usuario.usuarioId, motivoBaja });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCerrar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-red-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-red-100 bg-red-50 px-7 py-5">
          <div>
            <span className="mb-1 inline-block rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-800">
              Baja lógica auditable
            </span>
            <h2 className="text-lg font-black text-red-950">
              Inhabilitar cuenta de usuario
            </h2>
          </div>
          <button
            type="button"
            onClick={props.onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-red-400 hover:text-red-700"
          >
            ✕
          </button>
        </div>

        <form className="space-y-4 p-7" onSubmit={onSubmit}>
          {props.errorMensaje && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-900"
            >
              {props.errorMensaje}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <p className="text-sm font-bold text-slate-800">
              {usuario.nombreCompleto}
            </p>
            <p className="text-slate-500">{usuario.correo}</p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-bold uppercase text-slate-700">
                Motivo institucional de baja *
              </label>
              <span
                className={`text-[11px] font-bold ${
                  longitud >= minChars ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {longitud} / {minChars} mín.
              </span>
            </div>
            <textarea
              rows={3}
              required
              value={motivoBaja}
              onChange={(e) => setMotivoBaja(e.target.value)}
              placeholder="Describe el motivo institucional de la baja (mínimo 10 caracteres)..."
              className="w-full resize-none rounded-xl border border-red-300 p-3 text-sm outline-none focus:ring-2 focus:ring-red-400"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={props.onCerrar}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={longitud < minChars || props.estaEnviando}
              className="rounded-xl bg-red-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 disabled:bg-red-300"
            >
              {props.estaEnviando
                ? 'Inhabilitando...'
                : 'Confirmar inhabilitación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalReactivarTransitorio({
  props,
}: {
  props: ModalReactivarUsuarioProps;
}) {
  const [centroId, setCentroId] = useState('');
  const [motivo, setMotivo] = useState('');
  const usuario = props.usuario;
  if (!usuario) return null;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void props.onConfirmar({
      usuarioId: usuario.usuarioId,
      centroId: centroId || null,
      motivo,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCerrar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50 px-7 py-5">
          <div>
            <span className="mb-1 inline-block rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Conserva historial completo
            </span>
            <h2 className="text-lg font-black text-emerald-950">
              Reactivar cuenta de usuario
            </h2>
          </div>
          <button
            type="button"
            onClick={props.onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-emerald-600 hover:text-emerald-900"
          >
            ✕
          </button>
        </div>

        <form className="space-y-4 p-7" onSubmit={onSubmit}>
          {props.errorMensaje && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-900"
            >
              {props.errorMensaje}
            </div>
          )}

          <div className="space-y-1 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <p className="text-sm font-bold text-slate-800">
              {usuario.nombreCompleto}
            </p>
            <p className="text-slate-500">{usuario.correo}</p>
            {usuario.fechaBajaTexto && (
              <p className="pt-1 text-slate-500">
                <strong>Baja anterior:</strong> {usuario.fechaBajaTexto}
              </p>
            )}
            {usuario.motivoBaja && (
              <p className="italic text-slate-500">
                &ldquo;{usuario.motivoBaja}&rdquo;
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">
              Asignar Centro Universitario al reactivar
            </label>
            <select
              value={centroId}
              onChange={(e) => setCentroId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
            >
              <option value="">Sin centro asignado (reactivar en espera)</option>
              {props.centrosDisponibles.map((c) => {
                const ocupado = usuario.rol === 'CONTRALOR' && c.estaOcupado;
                return (
                  <option key={c.centroId} value={c.centroId} disabled={ocupado}>
                    {ocupado
                      ? `${c.clave} (Ocupado)`
                      : c.estaOcupado
                        ? c.clave
                        : `${c.clave} (Vacante)`}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">
              Motivo de reactivación (opcional)
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Reincorporación al ciclo fiscal 2027"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={props.onCerrar}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={props.estaEnviando}
              className="rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-60"
            >
              {props.estaEnviando ? 'Reactivando...' : 'Confirmar reactivación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalHistorialTransitorio({
  props,
}: {
  props: ModalHistorialAdscripcionesProps;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCerrar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-7 py-5">
          <div>
            <h2 className="text-lg font-black text-[#15274D]">
              Historial de adscripciones
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {props.usuarioNombre} · {props.usuarioCorreo}
            </p>
          </div>
          <button
            type="button"
            onClick={props.onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-7">
          {props.estaCargando && (
            <p className="py-6 text-center text-xs font-semibold text-slate-500">
              Cargando historial de adscripciones...
            </p>
          )}
          {props.errorMensaje && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-bold text-red-900"
            >
              {props.errorMensaje}
            </div>
          )}
          {!props.estaCargando &&
            !props.errorMensaje &&
            props.historial.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">
                Sin movimientos de adscripción registrados.
              </p>
            )}
          {!props.estaCargando && props.historial.length > 0 && (
            <div className="ml-2.5 space-y-5 border-l-2 border-slate-200 pl-5">
              {props.historial.map((h) => (
                <div key={h.id} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#15274D] px-2 py-0.5 text-[11px] font-bold text-white">
                        {h.centroClave}
                      </span>
                      <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                        {h.rol}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-600">
                      {h.periodoTexto}
                    </span>
                  </div>
                  {h.motivo && (
                    <p className="text-xs text-slate-600">{h.motivo}</p>
                  )}
                  {h.asignadoPorNombre && (
                    <p className="text-[11px] text-slate-400">
                      Registrado por: {h.asignadoPorNombre}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-7 py-4">
          <button
            type="button"
            onClick={props.onCerrar}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-xs font-bold text-slate-700"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

function ModalConfirmacionTransitorio({
  props,
}: {
  props: ModalConfirmacionAccionProps;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCancelar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-amber-50 px-7 py-5">
          <h2 className="text-base font-black text-slate-900">{props.titulo}</h2>
          <button
            type="button"
            onClick={props.onCancelar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-500"
          >
            ✕
          </button>
        </div>
        <div className="space-y-4 p-7">
          {props.errorMensaje && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-900"
            >
              {props.errorMensaje}
            </div>
          )}
          <p className="text-sm leading-relaxed text-slate-600">
            {props.descripcion}
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={props.onCancelar}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={props.estaEjecutando}
              onClick={() => void props.onConfirmar()}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-indigo-700 disabled:opacity-60"
            >
              {props.estaEjecutando
                ? 'Procesando...'
                : props.etiquetaBotonConfirmar}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function JefaUsuariosPage() {
  const vm = useGestionPersonal();

  if (vm.estaCargando) {
    return (
      <div
        role="status"
        className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-sm font-semibold text-slate-500"
      >
        Cargando personal y centros universitarios...
      </div>
    );
  }

  if (vm.esAccesoDenegado) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 p-8 text-sm text-red-900"
      >
        <p className="font-black">Acceso denegado</p>
        <p className="mt-1">
          {vm.errorCarga ||
            'No cuentas con permisos para administrar personal en esta jurisdicción.'}
        </p>
      </div>
    );
  }

  if (vm.errorCarga && vm.kpis.totalCentros === 0) {
    return (
      <div
        role="alert"
        className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-8 text-sm text-red-900"
      >
        <p className="font-bold">No se pudo cargar la gestión de personal</p>
        <p>{vm.errorCarga}</p>
        <button
          type="button"
          onClick={() => void vm.onReintentarCarga()}
          className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {vm.toast && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold ${
            vm.toast.tono === 'red'
              ? 'border-red-200 bg-red-50 text-red-900'
              : vm.toast.tono === 'amber'
                ? 'border-amber-200 bg-amber-50 text-amber-950'
                : vm.toast.tono === 'indigo'
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <span>{vm.toast.mensaje}</span>
          <button
            type="button"
            onClick={vm.onCerrarToast}
            aria-label="Cerrar notificación"
            className="font-bold opacity-75 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* Barra de herramientas */}
      <div className="flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <input
          type="text"
          value={vm.busqueda}
          onChange={(e) => vm.onCambiarBusqueda(e.target.value)}
          placeholder="Buscar por nombre, correo o clave de centro..."
          className="w-full max-w-md rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!vm.kpis.permiteIntercambio}
            title={
              vm.kpis.permiteIntercambio
                ? 'Intercambiar dos Contralores Titulares activos de tu jurisdicción'
                : 'Se requieren al menos 2 centros con Contralor Titular activo'
            }
            onClick={vm.onAbrirIntercambioGlobal}
            className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-bold text-[#15274D] hover:bg-slate-200 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            Intercambio Bienal (A ↔ B)
          </button>

          <button
            type="button"
            onClick={vm.onAbrirInvitarGlobal}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700"
          >
            + Invitar Usuario
          </button>
        </div>
      </div>

      {/* Pestañas */}
      <div
        className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-1"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={vm.pestanaActiva === 'centros'}
          onClick={() => vm.onCambiarPestana('centros')}
          className={`rounded-t-xl border-b-2 px-4 py-2.5 text-xs font-bold ${
            vm.pestanaActiva === 'centros'
              ? 'border-indigo-600 bg-white text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Centros y Titulares ({vm.kpis.totalCentros})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vm.pestanaActiva === 'invitaciones'}
          onClick={() => vm.onCambiarPestana('invitaciones')}
          className={`rounded-t-xl border-b-2 px-4 py-2.5 text-xs font-bold ${
            vm.pestanaActiva === 'invitaciones'
              ? 'border-indigo-600 bg-white text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Invitaciones Pendientes ({vm.kpis.invitacionesPendientes})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vm.pestanaActiva === 'otros'}
          onClick={() => vm.onCambiarPestana('otros')}
          className={`rounded-t-xl border-b-2 px-4 py-2.5 text-xs font-bold ${
            vm.pestanaActiva === 'otros'
              ? 'border-indigo-600 bg-white text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Sin Centro e Inhabilitados ({vm.kpis.totalOtrosUsuarios})
        </button>
      </div>

      {/* Pestaña 1: Centros */}
      {vm.pestanaActiva === 'centros' &&
        (vm.centrosFiltrados.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
            <p className="text-sm font-bold text-[#15274D]">
              {vm.busqueda
                ? `Sin coincidencias para "${vm.busqueda}"`
                : 'Sin Centros Universitarios asignados'}
            </p>
            {vm.busqueda && (
              <button
                type="button"
                onClick={vm.onLimpiarBusqueda}
                className="mt-3 rounded-xl bg-slate-100 px-4 py-2 font-bold text-slate-700"
              >
                Limpiar búsqueda
              </button>
            )}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {vm.centrosFiltrados.map((centro) => (
              <article
                key={centro.id}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-sm ${
                  centro.estaVacante
                    ? 'border-dashed border-slate-300'
                    : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-6 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="rounded-lg bg-[#15274D] px-3 py-1 text-xs font-bold text-white">
                        {centro.clave}
                      </span>
                      <h3 className="truncate text-sm font-bold text-slate-800">
                        {centro.nombre}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-bold ${
                        centro.estaVacante
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {centro.estaVacante ? 'Vacante' : 'Con Titular'}
                    </span>
                  </div>

                  {centro.contralorActual ? (
                    <div className="space-y-2 p-6">
                      <p className="text-sm font-bold text-slate-800">
                        {centro.contralorActual.nombreCompleto}
                      </p>
                      <p className="text-xs text-slate-500">
                        {centro.contralorActual.correo}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                        <span className="rounded-md bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                          Contralor Titular
                        </span>
                        {centro.contralorActual.fechaAsignacionTexto && (
                          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
                            Desde: {centro.contralorActual.fechaAsignacionTexto}
                          </span>
                        )}
                        <span className="rounded-md bg-indigo-50 px-2.5 py-1 font-bold text-indigo-700">
                          {centro.etiquetaAuditores}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 p-6 text-center">
                      <p className="text-sm font-bold text-slate-600">
                        Sin Contralor Titular asignado
                      </p>
                      <span className="inline-block rounded-md border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                        {centro.etiquetaAuditores}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3">
                  {centro.contralorActual ? (
                    <>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (centro.contralorActual) {
                              vm.onSolicitarRecuperacion(
                                centro.contralorActual.usuarioId,
                                centro.contralorActual.nombreCompleto,
                                centro.contralorActual.correo,
                              );
                            }
                          }}
                          className="text-xs font-bold text-slate-500 hover:text-indigo-600"
                        >
                          Enviar recuperación
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (centro.contralorActual) {
                              vm.onAbrirHistorial(
                                centro.contralorActual.usuarioId,
                                centro.contralorActual.nombreCompleto,
                                centro.contralorActual.correo,
                              );
                            }
                          }}
                          className="text-xs font-bold text-slate-500 hover:text-indigo-600"
                        >
                          Ver historial
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!vm.kpis.permiteIntercambio}
                          onClick={() =>
                            vm.onAbrirIntercambioDesdeCentro(centro.id)
                          }
                          className="rounded-lg px-3 py-1.5 text-xs font-bold text-indigo-600 hover:bg-indigo-50 disabled:text-slate-300"
                        >
                          Intercambiar
                        </button>
                        <button
                          type="button"
                          onClick={() => vm.onAbrirGestionarPlantel(centro.id)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          Gestionar Plantel
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => vm.onAbrirGestionarPlantel(centro.id)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
                      >
                        Gestionar Plantel
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            vm.onAbrirAsignarPorCentro('CONTRALOR', centro.id)
                          }
                          className="rounded-xl bg-[#15274D] px-3.5 py-2 text-xs font-bold text-white"
                        >
                          Asignar existente
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            vm.onAbrirInvitarEnCentro('CONTRALOR', centro.id)
                          }
                          className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700"
                        >
                          + Invitar nuevo
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            ))}
          </section>
        ))}

      {/* Pestaña 2: Invitaciones */}
      {vm.pestanaActiva === 'invitaciones' &&
        (vm.invitacionesFiltradas.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
            <p className="text-sm font-bold text-[#15274D]">
              No hay invitaciones pendientes
            </p>
          </div>
        ) : (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3.5">Invitado</th>
                    <th className="px-6 py-3.5">Rol</th>
                    <th className="px-6 py-3.5">Centro Destino</th>
                    <th className="px-6 py-3.5">Vigencia</th>
                    <th className="px-6 py-3.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {vm.invitacionesFiltradas.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-800">
                          {inv.nombreCompleto}
                        </p>
                        <p className="text-xs text-slate-500">{inv.correo}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                          {inv.rol}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-700">
                        {inv.centroClaveTexto}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        Expira:{' '}
                        <strong className="text-slate-700">
                          {inv.expiraEnTexto}
                        </strong>
                      </td>
                      <td className="space-x-2 whitespace-nowrap px-6 py-4 text-right">
                        <button
                          type="button"
                          disabled={vm.invitacionEnProcesoId === inv.id}
                          onClick={() => void vm.onReenviarInvitacion(inv.id)}
                          className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                        >
                          {vm.invitacionEnProcesoId === inv.id
                            ? 'Enviando...'
                            : 'Reenviar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => vm.onSolicitarRevocarInvitacion(inv)}
                          className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100"
                        >
                          Revocar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

      {/* Pestaña 3: Sin Centro e Inhabilitados */}
      {vm.pestanaActiva === 'otros' &&
        (vm.usuariosSinCentroFiltrados.length === 0 &&
        vm.usuariosInhabilitadosFiltrados.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
            <p className="text-sm font-bold text-[#15274D]">
              Sin usuarios pendientes ni bajas
            </p>
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {vm.usuariosSinCentroFiltrados.map((u) => (
              <article
                key={u.usuarioId}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="mb-2 inline-block rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      Activo · Sin centro asignado
                    </span>
                    <h4 className="text-sm font-bold text-slate-800">
                      {u.nombreCompleto}
                    </h4>
                    <p className="text-xs text-slate-500">{u.correo}</p>
                    {u.ultimoCentroClave && (
                      <p className="mt-1 text-xs text-slate-500">
                        Último plantel: <strong>{u.ultimoCentroClave}</strong>
                        {u.fechaSalidaTexto ? ` (hasta ${u.fechaSalidaTexto})` : ''}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                    {u.rol}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        vm.onSolicitarRecuperacion(
                          u.usuarioId,
                          u.nombreCompleto,
                          u.correo,
                        )
                      }
                      className="text-xs font-bold text-slate-500 hover:text-indigo-600"
                    >
                      Recuperación
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        vm.onAbrirHistorial(
                          u.usuarioId,
                          u.nombreCompleto,
                          u.correo,
                        )
                      }
                      className="text-xs font-bold text-slate-500 hover:text-indigo-600"
                    >
                      Ver historial
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        vm.onAbrirInhabilitar({
                          usuarioId: u.usuarioId,
                          nombreCompleto: u.nombreCompleto,
                          iniciales: u.iniciales,
                          correo: u.correo,
                          rol: u.rol,
                          centroActualId: null,
                          centroActualClave: null,
                        })
                      }
                      className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600"
                    >
                      Inhabilitar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        vm.onAbrirAsignarPorUsuario({
                          usuarioId: u.usuarioId,
                          nombreCompleto: u.nombreCompleto,
                          iniciales: u.iniciales,
                          correo: u.correo,
                          rol: u.rol,
                          centroActualId: null,
                          centroActualClave: null,
                        })
                      }
                      className="rounded-lg bg-[#15274D] px-4 py-1.5 text-xs font-bold text-white"
                    >
                      Asignar a Centro
                    </button>
                  </div>
                </div>
              </article>
            ))}

            {vm.usuariosInhabilitadosFiltrados.map((u) => (
              <article
                key={u.usuarioId}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="mb-2 inline-block rounded-md border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                      Inhabilitado
                      {u.fechaBajaTexto ? ` · Baja: ${u.fechaBajaTexto}` : ''}
                    </span>
                    <h4 className="text-sm font-bold text-slate-800">
                      {u.nombreCompleto}
                    </h4>
                    <p className="text-xs text-slate-500">{u.correo}</p>
                    {u.motivoBaja && (
                      <p className="mt-2 text-xs italic text-slate-500">
                        &ldquo;{u.motivoBaja}&rdquo;
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                    {u.rol}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      vm.onAbrirHistorial(
                        u.usuarioId,
                        u.nombreCompleto,
                        u.correo,
                      )
                    }
                    className="text-xs font-bold text-slate-500 hover:text-indigo-600"
                  >
                    Ver historial preservado
                  </button>
                  <button
                    type="button"
                    onClick={() => vm.onAbrirReactivar(u)}
                    className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Reactivar Cuenta
                  </button>
                </div>
              </article>
            ))}
          </section>
        ))}

      {/* Suite de 8 modales transitorios conectados 100 % al ViewModel (sustituible por FE-UI-05) */}
      {vm.modalInvitar.estaAbierto && (
        <ModalInvitarTransitorio props={vm.modalInvitar} />
      )}
      {vm.modalAsignar.estaAbierto && (
        <ModalAsignarTransitorio props={vm.modalAsignar} />
      )}
      {vm.modalPlantel.estaAbierto && (
        <ModalPlantelTransitorio props={vm.modalPlantel} />
      )}
      {vm.modalIntercambio.estaAbierto && (
        <ModalIntercambioTransitorio props={vm.modalIntercambio} />
      )}
      {vm.modalInhabilitar.estaAbierto && (
        <ModalInhabilitarTransitorio props={vm.modalInhabilitar} />
      )}
      {vm.modalReactivar.estaAbierto && (
        <ModalReactivarTransitorio props={vm.modalReactivar} />
      )}
      {vm.modalHistorial.estaAbierto && (
        <ModalHistorialTransitorio props={vm.modalHistorial} />
      )}
      {vm.modalConfirmacion.estaAbierto && (
        <ModalConfirmacionTransitorio props={vm.modalConfirmacion} />
      )}
    </div>
  );
}
