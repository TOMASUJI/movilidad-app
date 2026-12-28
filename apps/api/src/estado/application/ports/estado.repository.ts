import type { EstadoPersistido } from '../../domain/estado-aplicacion.js';

// Define cómo guardar y recuperar el estado, sin depender de Prisma.
export interface EstadoRepository {
  // Devuelve los datos almacenados, o null si el usuario no tiene estado guardado.
  // Usamos unknown porque debemos validar su formato antes de utilizarlos.
  cargar(idUsuario: string): Promise<unknown>;

  // Guarda o reemplaza el estado de ese usuario.
  guardar(idUsuario: string, datos: EstadoPersistido): Promise<void>;
}

export const ESTADO_REPOSITORY = Symbol('ESTADO_REPOSITORY');