import type {
  EstadoAplicacion,
  ResultadoRecuperacion,
} from '../domain/estado-aplicacion.js';
import type { EstadoRepository } from './ports/estado.repository.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import { EstadoAplicacionObservable } from './estado-aplicacion-observable.js';
import { PersistirEstadoObserver } from './persistir-estado.observer.js';

// Coordina la recuperación y actualización del estado del usuario autenticado.
export class EstadoService {
  constructor(
    private readonly sesiones: SesionService,
    private readonly repositorio: EstadoRepository,
    private readonly estadoInicial: EstadoAplicacion,
  ) {}

  // Recupera el estado guardado o utiliza la configuración inicial.
  async recuperar(token: string): Promise<ResultadoRecuperacion> {
    const usuario = await this.sesiones.usuarioDeSesion(token);

    let datos: unknown;

    try {
      datos = await this.repositorio.cargar(usuario.id);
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

  // Comunicará el cambio al observable y esperará su persistencia.
  async actualizar(token: string, estado: EstadoAplicacion): Promise<void> {
    // Obtiene el usuario desde la sesión para guardar únicamente su estado.
    const usuario = await this.sesiones.usuarioDeSesion(token);

    const observable = new EstadoAplicacionObservable(estado);

    observable.suscribir(
      new PersistirEstadoObserver(usuario.id, this.repositorio),
    );

    // Espera la notificación y el guardado antes de finalizar.
    await observable.actualizar(estado);
  }

  private esEstadoValido(datos: unknown): datos is EstadoAplicacion {
    if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) {
      return false;
    }

    if (
      !('tema' in datos) ||
      typeof datos.tema !== 'string' ||
      !('metodoPredeterminado' in datos) ||
      !['COCHE', 'A_PIE', 'BICICLETA'].includes(
        String(datos.metodoPredeterminado),
      ) ||
      !('idVehiculoPredeterminado' in datos) ||
      !(
        datos.idVehiculoPredeterminado === null ||
        typeof datos.idVehiculoPredeterminado === 'string'
      ) ||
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
