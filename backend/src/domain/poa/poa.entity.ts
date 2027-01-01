import { Actor } from '@domain/roles/actor.interface';
import { EstadosPoa } from './estados-poa.enum';
import { ActividadSnapshot } from './value-objects/actividad-snapshot.value-object';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ValidacionIntegridadException } from '@domain/excepciones/validacion-integridad.exception';
import { validarPermisoDeDominio } from '@domain/shared/utils/autorizacion.utils';
import { Permisos } from '@domain/roles/permisos.enum';
import { Roles } from '@domain/roles/roles.enum';

export class PoaEntity {
  constructor(
    private readonly id: string,
    private readonly anioFiscal: number,
    private readonly contralorId: string | null,
    private readonly centroUniversitarioId: string,

    private estado: EstadosPoa,
    private mensajeResolucion: string | null = null,
    private actividades: ActividadSnapshot[] = [],

    private fechaAprobado: Date | null = null,
    private fechaDevolucion: Date | null = null,
    private ultimaSecuenciaActividad: number = 0,

    private idUsuarioJefaCentro?: string,
    private contextoSeguridadCargado: boolean = false,
  ) {}

  // Funciones Auxiliares
  private validarEstadoInicial(estadoInicial: EstadosPoa[]): void {
    if (!estadoInicial.includes(this.estado)) {
      throw new ReglaNegocioException(
        `Operación inválida. La POA está en ${this.estado}, pero requiere estar en: ${estadoInicial.join(' o ')}.`,
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }
  }

  private validarTenencia(
    actorActual: Actor,
    idUsuarioActual: string,
    centroIdSesion: string | null = null,
  ): void {
    if (!this.contextoSeguridadCargado) {
      throw new Error(
        'Se intentó evaluar autorización sin haber inyectado el contexto de seguridad primero en la entidad POA.',
      );
    }

    if (
      actorActual.rol === Roles.JEFA &&
      this.idUsuarioJefaCentro !== idUsuarioActual
    ) {
      throw new ReglaNegocioException(
        `La Jefatura no tiene jurisdicción sobre el Centro Universitario de este POA.`,
        CodigoDeViolacion.ROL_INVALIDO,
      );
    }

    if (
      actorActual.rol === Roles.CONTRALOR &&
      (centroIdSesion === null ||
        centroIdSesion !== this.centroUniversitarioId)
    ) {
      throw new ReglaNegocioException(
        `El Contralor no pertenece al Centro Universitario propietario de este POA.`,
        CodigoDeViolacion.ROL_INVALIDO,
      );
    }
  }

  //Getters
  public getId(): string {
    return this.id;
  }

  public getContralorId(): string | null {
    return this.contralorId;
  }

  public getCentroUniversitarioId(): string {
    return this.centroUniversitarioId;
  }

  public getMensajeResolucion(): string | null {
    return this.mensajeResolucion;
  }

  public getEstadosPoa(): EstadosPoa {
    return this.estado;
  }

  public getActividades(): ActividadSnapshot[] {
    return [...this.actividades];
  }

  public getAnioFiscal(): number {
    return this.anioFiscal;
  }

  public getFechaAprobado(): Date | null {
    return this.fechaAprobado;
  }

  public getFechaDevolucion(): Date | null {
    return this.fechaDevolucion;
  }

  public cargarSnapshotsActividades(snapshots: ActividadSnapshot[]): void {
    this.actividades = snapshots;
  }

  public getUltimaSecuenciaActividad(): number {
    return this.ultimaSecuenciaActividad;
  }

  public generarFolioNuevaActividad(): string {
    this.ultimaSecuenciaActividad += 1;
    return this.ultimaSecuenciaActividad.toString().padStart(2, '0');
  }

  /**
   * Permiso Necesario: Permisos.GESTIONAR_TRABAJO_POA
   */

  public getIdUsuarioJefaCentro(): string | undefined {
    return this.idUsuarioJefaCentro;
  }

  public validarEdicion(
    actorActual: Actor,
    idUsuarioActual: string,
    centroIdSesion: string | null = null,
  ): void {
    this.validarEstadoInicial([EstadosPoa.BORRADOR, EstadosPoa.DEVUELTA]);

    validarPermisoDeDominio(
      actorActual,
      Permisos.GESTIONAR_CONTENIDO_POA,
      'Agregar o modificar actividades en la POA',
    );

    this.validarTenencia(actorActual, idUsuarioActual, centroIdSesion);
  }

  public enviarARevision(
    actorActual: Actor,
    idUsuarioActual: string,
    totalRezagadasEsperadas: number,
    centroIdSesion: string | null = null,
  ): void {
    //Fallo rápido de Estados
    //Una POA solo puede pasar a EN_REVISIÓN si viene del estado BORRADOR
    this.validarEstadoInicial([EstadosPoa.BORRADOR, EstadosPoa.DEVUELTA]);

    validarPermisoDeDominio(
      actorActual,
      Permisos.GESTIONAR_TRABAJO_POA,
      `Pasar de estado ${this.estado} a ${EstadosPoa.EN_REVISION}`,
    );

    this.validarTenencia(actorActual, idUsuarioActual, centroIdSesion);
    // Validaciones y recopialción de logs
    const erroresPoa: ReglaNegocioException[] = [];

    // Regla 1: Se deben incluir todas las actividades rezagadas
    const rezagadasIncluidas = this.actividades.filter(
      (act) => act.esRezago,
    ).length;

    if (rezagadasIncluidas < totalRezagadasEsperadas) {
      const faltantes = totalRezagadasEsperadas - rezagadasIncluidas;
      erroresPoa.push(
        new ReglaNegocioException(
          `Obligatorio: Faltan ${faltantes} actividades rezagadas por incluirse en el POA. (Se esperaban ${totalRezagadasEsperadas}, pero solo se incluyeron ${rezagadasIncluidas}).`,
          CodigoDeViolacion.DATOS_INSUFICIENTES,
        ),
      );
    }

    // Regla 2: Se tiene que tener mínimo una Actividad Principal
    if (this.actividades.length === 0) {
      erroresPoa.push(
        new ReglaNegocioException(
          `El POA debe tener por lo menos 1 Actividad Principal`,
          CodigoDeViolacion.DATOS_INSUFICIENTES,
        ),
      );
    }

    // Regla 3: Revisar la integridad de cada actividad
    for (const actividad of this.actividades) {
      const excepcionesActividad = actividad.mensajesValidacion.map(
        (mensaje) =>
          new ReglaNegocioException(
            mensaje,
            CodigoDeViolacion.DATOS_INSUFICIENTES,
          ),
      );

      erroresPoa.push(...excepcionesActividad);
    }

    // Verificamos si se captó algún log de error
    if (erroresPoa.length > 0) {
      throw new ValidacionIntegridadException(
        `La POA de ID ${this.id} no cumple con los requisitos para ser enviada a revisión:
- ${erroresPoa.map((e) => e.message).join('\n- ')}`,
        erroresPoa,
      );
    }

    // Actualizar el cambio de estado si lleg'o hasta aqui
    this.estado = EstadosPoa.EN_REVISION;
    // Limpiar el mensaje de resolución
    this.mensajeResolucion = null;
  }

  /**
   * Permiso Necesario: Permisos.GESTIONAR_TRABAJO_POA
   */
  public cancelarEnvio(
    actorActual: Actor,
    idUsuarioActual: string,
    centroIdSesion: string | null = null,
  ): void {
    //Solo una POA en estado EN_REVISION puede cancelar su envio
    this.validarEstadoInicial([EstadosPoa.EN_REVISION]);

    // 2. Validar permiso (JWT)
    validarPermisoDeDominio(
      actorActual,
      Permisos.GESTIONAR_TRABAJO_POA,
      `Cancelar un envío de una POA en estado ${this.estado}`,
    );

    //3. Validación de Tenencia (Owner Check)
    this.validarTenencia(actorActual, idUsuarioActual, centroIdSesion);

    //Autorizar el cambio de estado
    this.estado = EstadosPoa.BORRADOR;
  }

  /**
   * Permiso Necesario: Permisos.GESTIONAR_SUPERVISION_POA
   */
  public devolver(
    actorActual: Actor,
    idUsuarioActual: string,
    retroalimentacion: string | null,
  ): void {
    // Solo una POA en estado EN_REVISION puede pasar al estado DEVUELTO
    this.validarEstadoInicial([EstadosPoa.EN_REVISION]);

    const logAccion = `Pasar POA del estado ${this.estado} a ${EstadosPoa.DEVUELTA}`;

    validarPermisoDeDominio(
      actorActual,
      Permisos.GESTIONAR_SUPERVISION_POA,
      logAccion,
    );

    // Inyectamos la validación Multitenant de la JEFA
    this.validarTenencia(actorActual, idUsuarioActual);

    // Se tiene que devolver con al menos una observación
    if (retroalimentacion === null || retroalimentacion.length === 0) {
      throw new ReglaNegocioException(
        `Para pasar al estado ${EstadosPoa.DEVUELTA} se tiene que anexar algún comentario`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    // Autorizar el cambio de estado
    this.estado = EstadosPoa.DEVUELTA;
    this.mensajeResolucion = retroalimentacion;
    this.fechaDevolucion = new Date();
  }

  /**
   * Permiso Necesario: Permisos.GESTIONAR_SUPERVISION_POA
   */

  public autorizar(
    actorActual: Actor,
    idUsuarioActual: string,
    fecha: Date,
  ): void {
    // Validar el estado inicial
    this.validarEstadoInicial([EstadosPoa.EN_REVISION]);

    const logAccion = `Pasar una POA del estado ${this.estado} al ${EstadosPoa.AUTORIZADA}`;
    validarPermisoDeDominio(
      actorActual,
      Permisos.GESTIONAR_SUPERVISION_POA,
      logAccion,
    );

    // Validación Multitenant de la JEFA
    this.validarTenencia(actorActual, idUsuarioActual);

    // Actualizar el Estado
    this.estado = EstadosPoa.AUTORIZADA;
    this.fechaAprobado = fecha;
  }

  public calcularAvanceGlobal(): number {
    // Solo se puede calcular el avance de una POA en estado AUTORIZADA
    this.validarEstadoInicial([EstadosPoa.AUTORIZADA]);

    // Evitar división entre 0
    if (this.actividades.length === 0) {
      return 0;
    }

    const sumaPorcentajes = this.actividades.reduce(
      (suma, actividad) => suma + actividad.porcentajeAvance,
      0,
    );

    const avance = sumaPorcentajes / this.actividades.length;
    return Math.round(avance * 100) / 100;
  }

  public inyectarContextoDeSeguridad(
    idUsuarioJefaCentro: string | null,
  ): void {
    this.idUsuarioJefaCentro = idUsuarioJefaCentro ?? undefined;
    this.contextoSeguridadCargado = true;
  }
}
