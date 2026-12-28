import type { PrismaClient } from '../../generated/prisma/client.js';
import type { EstadoRepository } from '../application/ports/estado.repository.js';
import type { EstadoPersistido } from '../domain/estado-aplicacion.js';

// Adaptador que almacenará el estado de cada usuario mediante Prisma.
export class PrismaEstadoRepository implements EstadoRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async cargar(idUsuario: string): Promise<unknown> {
    const guardado = await this.prisma.estadoUsuario.findUnique({
      where: { idUsuario },
    });

    return guardado ? guardado.datos : null;
  }

  async guardar(idUsuario: string, datos: EstadoPersistido): Promise<void> {
    // Construye un documento JSON compatible con Prisma.
    const documento = {
      version: datos.version,
      estado: {
        ...datos.estado,
        mapa: { ...datos.estado.mapa },
      },
    };

    // Crea el estado en el primer guardado y lo reemplaza en los siguientes.
    await this.prisma.estadoUsuario.upsert({
      where: { idUsuario },
      create: {
        idUsuario,
        datos: documento,
      },
      update: {
        datos: documento,
      },
    });
  }
}
