import type { PrismaClient } from '../../generated/prisma/client.js';
import type { EstadoRepository } from '../application/ports/estado.repository.js';
import type { EstadoPersistido } from '../domain/estado-aplicacion.js';

// Adaptador que almacenará el estado de cada usuario mediante Prisma.
export class PrismaEstadoRepository implements EstadoRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async cargar(idUsuario: string): Promise<unknown> {
    throw new Error('No implementado (HU30)');
  }

  async guardar(
    idUsuario: string,
    datos: EstadoPersistido,
  ): Promise<void> {
    throw new Error('No implementado (HU30)');
  }
}