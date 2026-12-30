import type {
  EstadoAplicacion,
  ResultadoRecuperacion,
} from '../domain/estado-aplicacion.js';
import type { EstadoRepository } from './ports/estado.repository.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import { EstadoAplicacionObservable } from './estado-aplicacion-observable.js';
import type { ObservadorEstado } from './ports/observador-estado.js';

// Quien construye el servicio decide qué observadores tiene cada usuario.
export type FabricaObservadores = (idUsuario: string) => ObservadorEstado[];

// Coordina la recuperación y actualización del estado del usuario autenticado.
export class EstadoService {
  // Un sujeto por usuario, conservado durante la vida del servicio.
  private readonly observables = new Map<string, EstadoAplicacionObservable>();

  constructor(
    private readonly sesiones: SesionService,
    private readonly repositorio: EstadoRepository,
    private readonly estadoInicial: EstadoAplicacion,
    private readonly crearObservadores: FabricaObservadores,
  ) {}

  // Recupera el estado guardado o utiliza la configuración inicial.
  async recuperar(token: string): Promise<ResultadoRecuperacion> {
    const usuario = await this.sesiones.usuarioDeSesion(token);
    const resultado = await this.leerEstadoGuardado(usuario.id);

    // Lo recuperado ya está guardado: restaura sin notificar.
    this.observableDe(usuario.id, resultado.estado).restaurar(resultado.estado);
    return resultado;
  }

  // Comunica el cambio al sujeto del usuario y espera a sus observadores.
  async actualizar(token: string, estado: EstadoAplicacion): Promise<void> {
    const usuario = await this.sesiones.usuarioDeSesion(token);
    await this.observableDe(usuario.id, estado).actualizar(estado);
  }

  private observableDe(
    idUsuario: string,
    estado: EstadoAplicacion,
  ): EstadoAplicacionObservable {
    let observable = this.observables.get(idUsuario);
    if (!observable) {
      observable = new EstadoAplicacionObservable(estado);
      for (const observador of this.crearObservadores(idUsuario)) {
        observable.suscribir(observador);
      }
      this.observables.set(idUsuario, observable);
    }
    return observable;
  }

  // Lee y valida el documento sin modificar el almacenamiento.
  private async leerEstadoGuardado(
    idUsuario: string,
  ): Promise<ResultadoRecuperacion> {
    let datos: unknown;

    try {
      datos = await this.repositorio.cargar(idUsuario);
    } catch {
      // Permite continuar con valores iniciales si falla el almacenamiento.
      return {
        estado: structuredClone(this.estadoInicial),
        origen: 'INICIAL',
        aviso: 'ALMACENAMIENTO_NO_DISPONIBLE',
      };
    }

    if (datos === null) {
      return {
        estado: structuredClone(this.estadoInicial),
        origen: 'INICIAL',
        aviso: null,
      };
    }

    // Comprueba la estructura mínima antes de consultar la versión.
    if (
      typeof datos !== 'object' ||
      Array.isArray(datos) ||
      !('version' in datos) ||
      typeof datos.version !== 'number' ||
      !Number.isInteger(datos.version)
    ) {
      return {
        estado: structuredClone(this.estadoInicial),
        origen: 'INICIAL',
        aviso: 'DATOS_CORRUPTOS',
      };
    }

    // Actualmente solo sabemos recuperar documentos de la versión 1.
    if (datos.version !== 1) {
      return {
        estado: structuredClone(this.estadoInicial),
        origen: 'INICIAL',
        aviso: 'VERSION_INCOMPATIBLE',
      };
    }

    if (!('estado' in datos) || !this.esEstadoValido(datos.estado)) {
      return {
        estado: structuredClone(this.estadoInicial),
        origen: 'INICIAL',
        aviso: 'DATOS_CORRUPTOS',
      };
    }

    return {
      estado: structuredClone(datos.estado),
      origen: 'PERSISTIDO',
      aviso: null,
    };
  }

  private esEstadoValido(datos: unknown): datos is EstadoAplicacion {
    if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) {
      return false;
    }

    if (
      !('tema' in datos) ||
      typeof datos.tema !== 'string' ||
      !('mapa' in datos)
    ) {
      return false;
    }

    const mapa = datos.mapa;

    if (typeof mapa !== 'object' || mapa === null || Array.isArray(mapa)) {
      return false;
    }

    return (
      'latitud' in mapa &&
      typeof mapa.latitud === 'number' &&
      Number.isFinite(mapa.latitud) &&
      mapa.latitud >= -90 &&
      mapa.latitud <= 90 &&
      'longitud' in mapa &&
      typeof mapa.longitud === 'number' &&
      Number.isFinite(mapa.longitud) &&
      mapa.longitud >= -180 &&
      mapa.longitud <= 180 &&
      'zoom' in mapa &&
      typeof mapa.zoom === 'number' &&
      Number.isFinite(mapa.zoom)
    );
  }
}
