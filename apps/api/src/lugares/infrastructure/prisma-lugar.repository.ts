// Adaptador del puerto LugarRepository: guarda y lee lugares en PostgreSQL usando Prisma.
// De momento es un ESQUELETO: cada historia implementará el método que necesite (ATDD).

// ###### BLOQUE 1 ###### Imports
import type { PrismaClient } from '../../generated/prisma/client.js';
import type { Coordenadas, DatosLugar, Lugar } from '../domain/lugar.js';
import type { LugarRepository } from '../application/ports/lugar.repository.js';

// ###### BLOQUE 2 ###### La clase
export class PrismaLugarRepository implements LugarRepository {
  constructor(private readonly prisma: PrismaClient) {}       // Recibe la conexión ya abierta


  // ###### BLOQUE 3 ###### Métodos (cada historia implementa el suyo)
  async guardar(idUsuario: string, datos: DatosLugar): Promise<Lugar> {
    return this.prisma.lugar.create({ data: {...datos, idUsuario} });
  }

  async listarDeUsuario(idUsuario: string): Promise<Lugar[]> {
    return this.prisma.lugar.findMany({ where: { idUsuario } });   // Solo los lugares de ese usuario
  }

  async buscarPorCoordenada(idUsuario: string, coordenada: Coordenadas): Promise<Lugar | null> {
    return this.prisma.lugar.findFirst({where: {idUsuario, latitud:coordenada.latitud, longitud: coordenada.longitud}});
  }

  buscarPorId(id: string): Promise<Lugar | null> {
    return this.prisma.lugar.findUnique({ where: { id } });
  }

  async actualizar(lugar: Lugar): Promise<Lugar> {
    return this.prisma.lugar.update({
      where: { id: lugar.id },
      data: {
        nombre: lugar.nombre,
        latitud: lugar.latitud,
        longitud: lugar.longitud,
        alias: lugar.alias,
        favorito: lugar.favorito,
      },
    });
  }

  async eliminar(id: string): Promise<void> {
    throw new Error('No implementado (HU09)');
  }
}
