import type { EstadoAplicacion } from '../../domain/estado-aplicacion.js';

// Contrato de los observadores que reaccionan a cambios del estado.
export interface ObservadorEstado {
  // El observable esperará a que el observador termine su tarea.
  actualizar(estado: EstadoAplicacion): Promise<void>;
}