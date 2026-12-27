import type { EstadoAplicacion } from '../domain/estado-aplicacion.js';
import type { ObservadorEstado } from './ports/observador-estado.js';

// Cada instancia mantiene el estado de un único usuario.
export class EstadoAplicacionObservable {
  private estado: EstadoAplicacion;
  private readonly observadores = new Set<ObservadorEstado>();

  constructor(estadoInicial: EstadoAplicacion) {
    this.estado = structuredClone(estadoInicial);
  }

  suscribir(observador: ObservadorEstado): void {
    this.observadores.add(observador);
  }

  desuscribir(observador: ObservadorEstado): void {
    this.observadores.delete(observador);
  }

  obtenerEstado(): EstadoAplicacion {
    // Impide modificar el estado interno desde fuera del observable.
    return structuredClone(this.estado);
  }

  async actualizar(estado: EstadoAplicacion): Promise<void> {
    this.estado = structuredClone(estado);
    const instantanea = this.obtenerEstado();

    // Espera las notificaciones y propaga cualquier fallo del observador.
    for (const observador of this.observadores) {
      await observador.actualizar(structuredClone(instantanea));
    }
  }

  restaurar(estado: EstadoAplicacion): void {
    // Cargar datos existentes no debe disparar otro guardado.
    this.estado = structuredClone(estado);
  }
}