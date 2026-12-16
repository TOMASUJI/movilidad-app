import type { PrismaClient } from '../../generated/prisma/client.js';
import type { RutaRepository } from '../application/ports/ruta.repository.js';
import type { DatosRuta, Ruta } from '../domain/ruta.js';

export class PrismaRutaRepository implements RutaRepository {
  constructor(private readonly prisma: PrismaClient) {}       // Recibe la conexión ya abierta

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
  buscarPorId(idUsuario: string, id: string): Promise<Ruta | null> {
    throw new Error("No implementado (HU09, HU10)");
  }

  listarPorUsuario(idUsuario: string): Promise<Ruta[]> {
    throw new Error("No implementado (HU23)");
  }

  eliminarRuta(idUsuario: string, id: string): Promise<void> {
    throw new Error("No implementado (HU24)");
  }

  async buscarDuplicada( idUsuario: string, datos: DatosRuta ): Promise<Ruta | null> {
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
}
