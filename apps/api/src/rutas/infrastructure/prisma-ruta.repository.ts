import type { PrismaClient } from '../../generated/prisma/client.js';
import type { RutaRepository } from '../application/ports/ruta.repository.js';
import type { DatosRuta, Ruta } from '../domain/ruta.js';

export class PrismaRutaRepository implements RutaRepository {
  constructor(private readonly prisma: PrismaClient) {}       // Recibe la conexión ya abierta

  guardar(idUsuario: string, datos: DatosRuta): Promise<Ruta> {
    throw new Error("No implementado (HU22)")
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
}
