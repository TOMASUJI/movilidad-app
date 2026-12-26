import type { EstadoAplicacion } from '../domain/estado-aplicacion.js';
import type { ObservadorEstado } from './ports/observador-estado.js';

// Mantiene el estado de un usuario y comunica sus cambios a los observadores.
export class EstadoAplicacionObservable {
  constructor(estadoInicial: EstadoAplicacion) {
    throw new Error('No implementado (HU30)');
  }

  suscribir(observador: ObservadorEstado): void {
    throw new Error('No implementado (HU30)');
  }

  desuscribir(observador: ObservadorEstado): void {
    throw new Error('No implementado (HU30)');
  }

  obtenerEstado(): EstadoAplicacion {
    throw new Error('No implementado (HU30)');
  }

  // Los cambios deberán notificarse esperando a todos los observadores.
  async actualizar(estado: EstadoAplicacion): Promise<void> {
    throw new Error('No implementado (HU30)');
  }

  // Recuperar el estado inicial no debe provocar que vuelva a guardarse.
  restaurar(estado: EstadoAplicacion): void {
    throw new Error('No implementado (HU30)');
  }
}