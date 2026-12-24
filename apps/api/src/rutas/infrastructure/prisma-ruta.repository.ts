import type { PrismaClient } from '../../generated/prisma/client.js';
import type { RutaRepository } from '../application/ports/ruta.repository.js';
import type { DatosRuta, Ruta } from '../domain/ruta.js';

export class PrismaRutaRepository implements RutaRepository {
  constructor(private readonly prisma: PrismaClient) {} // Recibe la conexión ya abierta

  async guardar(idUsuario: string, datos: DatosRuta): Promise<Ruta> {
    const guardada = await this.prisma.ruta.create({
      data: {
        ...datos,
        idUsuario,
        favorito: false,
        trayecto: {
          type: datos.trayecto.type,
          coordinates: datos.trayecto.coordinates,
        },
      },
    });

    return {
      ...guardada,
      trayecto: datos.trayecto,
    };
  }
  async buscarPorId(idUsuario: string, id: string): Promise<Ruta | null> {
    const encontrada = await this.prisma.ruta.findFirst({
      where: { id, idUsuario },
    });

    if (!encontrada) {
      return null;
    }

    const trayecto = encontrada.trayecto;

    if (
      !trayecto ||
      typeof trayecto !== 'object' ||
      Array.isArray(trayecto) ||
      trayecto.type !== 'LineString' ||
      !Array.isArray(trayecto.coordinates)
    ) {
      throw new Error('El trayecto guardado no es válido');
    }

    const coordinates = trayecto.coordinates.map((punto): [number, number] => {
      if (
        !Array.isArray(punto) ||
        punto.length !== 2 ||
        typeof punto[0] !== 'number' ||
        typeof punto[1] !== 'number'
      ) {
        throw new Error('Las coordenadas guardadas no son válidas');
      }

      return [punto[0], punto[1]];
    });

    return {
      ...encontrada,
      trayecto: { type: 'LineString', coordinates },
    };
  }

  async listarPorUsuario(idUsuario: string): Promise<Ruta[]> {
    const guardadas = await this.prisma.ruta.findMany({
      where: { idUsuario },
      orderBy: [{ favorito: 'desc' }, { orden: 'asc' }],
    });

    return guardadas.map((ruta): Ruta => {
      const trayecto = ruta.trayecto;

      if (
        !trayecto ||
        typeof trayecto !== 'object' ||
        Array.isArray(trayecto) ||
        trayecto.type !== 'LineString' ||
        !Array.isArray(trayecto.coordinates)
      ) {
        throw new Error('El trayecto guardado no es válido');
      }

      const coordinates = trayecto.coordinates.map(
        (punto): [number, number] => {
          if (
            !Array.isArray(punto) ||
            punto.length !== 2 ||
            typeof punto[0] !== 'number' ||
            typeof punto[1] !== 'number'
          ) {
            throw new Error('Las coordenadas guardadas no son válidas');
          }

          return [punto[0], punto[1]];
        },
      );

      return {
        ...ruta,
        trayecto: { type: 'LineString', coordinates },
      };
    });
  }

  async eliminarRuta(idUsuario: string, id: string): Promise<void> {
    await this.prisma.ruta.delete({
      where: { id, idUsuario },
    });
  }

  async buscarDuplicada(
    idUsuario: string,
    datos: DatosRuta,
  ): Promise<Ruta | null> {
    const encontrada = await this.prisma.ruta.findFirst({
      where: {
        idUsuario,
        idOrigen: datos.idOrigen,
        idDestino: datos.idDestino,
        modo: datos.modo,
        tipo: datos.tipo,
      },
    });

    if (!encontrada) {
      return null;
    }

    return {
      ...encontrada,
      trayecto: datos.trayecto,
    };
  }

  async actualizarFavorito(
    idUsuario: string,
    id: string,
    favorito: boolean,
  ): Promise<void> {
    await this.prisma.ruta.update({
      where: { id, idUsuario },
      data: { favorito },
    });
  }
}
