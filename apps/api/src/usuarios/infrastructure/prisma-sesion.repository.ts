// Adaptador del puerto SesionRepository: guarda, busca y borra sesiones en PostgreSQL usando Prisma.
// guardar(), buscarPorToken() y eliminar() implementados (HU02, HU05, HU04).

// ###### BLOQUE 1 ###### Imports
import type { PrismaClient } from '../../generated/prisma/client.js';                // ../../ = src/
import type { Sesion } from '../domain/usuario.js';                                  // Sesion está en usuario.ts (bloque 2)
import type { SesionRepository } from '../application/ports/sesion.repository.js';   // El puerto que vamos a implementar


// ###### BLOQUE 2 ###### La clase
export class PrismaSesionRepository implements SesionRepository {
  constructor(private readonly prisma: PrismaClient) {}       // Recibe la conexión ya abierta

  async guardar(sesion: Sesion): Promise<Sesion> {
    return this.prisma.sesion.create({                        // Al guardar la sesion se crea
      data: sesion,
    });
  }
  async buscarPorToken(token: string): Promise<Sesion | null>{  // ¿Esta "pulsera" es válida? (HU03, HU04, HU05, vehículos)
    return this.prisma.sesion.findUnique({ where: { token } });
  }
  async eliminar(token: string): Promise<void> {
    await this.prisma.sesion.delete({
      where: { token },
    });
  }
}
