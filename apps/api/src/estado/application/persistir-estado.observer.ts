import type { EstadoAplicacion } from '../domain/estado-aplicacion.js';
import type { EstadoRepository } from './ports/estado.repository.js';
import type { ObservadorEstado } from './ports/observador-estado.js';

// Guarda los cambios del estado del usuario al que está asociado.
export class PersistirEstadoObserver implements ObservadorEstado {
  constructor(
    private readonly idUsuario: string,
    private readonly repositorio: EstadoRepository,
  ) {}

  async actualizar(estado: EstadoAplicacion): Promise<void> {
    // Guarda una copia del estado con la versión del formato actual.
    await this.repositorio.guardar(this.idUsuario, {
      version: 1,
      estado: structuredClone(estado),
    });
  }
}
