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
    // La autenticación se comprueba antes de acceder al estado guardado.
    const usuario = await this.sesiones.usuarioDeSesion(token);
    const datos = await this.repositorio.cargar(usuario.id);

    // Si nunca ha guardado preferencias, utiliza la configuración inicial.
    if (datos === null) {
      return {
        estado: structuredClone(this.estadoInicial),
        origen: 'INICIAL',
        aviso: null,
      };
    }

    // Pendiente: validar la versión y el contenido del documento.
    throw new Error('No implementado (HU30)');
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
}
