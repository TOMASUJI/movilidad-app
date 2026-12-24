import type { DatosRuta, Ruta } from '../../domain/ruta.js';

export interface RutaRepository {
  // Guardar la ruta
  guardar(idUsuario: string, datos: DatosRuta): Promise<Ruta>;

  // Buscar la ruta por su id
  buscarPorId(idUsuario: string, id: string): Promise<Ruta | null>;

  // Listar todas las rutas guardadas del usuario
  listarPorUsuario(idUsuario: string): Promise<Ruta[]>;

  // Eliminar la ruta que seleccione el usuario
  eliminarRuta(idUsuario: string, id: string): Promise<void>;

  // Buscar si ya existe una ruta guardada con los mismos datos
  buscarDuplicada(idUsuario: string, datos: DatosRuta): Promise<Ruta | null>;

  actualizarFavorito(idUsuario: string, id: string, favorito: boolean,): Promise<void>;
}

export const RUTA_REPOSITORY = Symbol('RUTA_REPOSITORY');
