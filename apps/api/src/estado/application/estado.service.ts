import type {
  EstadoAplicacion,
  ResultadoRecuperacion,
} from '../domain/estado-aplicacion.js';
import type { EstadoRepository } from './ports/estado.repository.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';

// Coordina la recuperación y actualización del estado del usuario autenticado.
export class EstadoService {
  constructor(
    private readonly sesiones: SesionService,
    private readonly repositorio: EstadoRepository,
    private readonly estadoInicial: EstadoAplicacion,
  ) {}

  // Recupera el estado guardado o utiliza la configuración inicial.
  async recuperar(token: string): Promise<ResultadoRecuperacion> {
    throw new Error('No implementado (HU30)');
  }

  // Comunicará el cambio al observable y esperará su persistencia.
  async actualizar(
    token: string,
    estado: EstadoAplicacion,
  ): Promise<void> {
    throw new Error('No implementado (HU30)');
  }
}