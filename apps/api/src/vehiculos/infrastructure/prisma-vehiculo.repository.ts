// Adaptador del puerto VehiculoRepository: guarda y lee vehículos en PostgreSQL usando Prisma.
// De momento es un ESQUELETO: cada historia implementará el método que necesite (ATDD).

import { NotImplementedException } from '@nestjs/common';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { VehiculoRepository } from "../application/ports/vehiculo.repository.js";
import { DatosVehiculo, Vehiculo } from "../domain/vehiculo.js";

export class PrismaVehiculoRepository implements VehiculoRepository{

  constructor(private readonly prisma: PrismaClient) {}

  async guardar(idUsuario: string, datos: DatosVehiculo): Promise<Vehiculo> {
    return this.prisma.vehiculo.create({  data: {...datos, idUsuario } });
  }

  async buscarPorMatricula(idUsuario: string, matricula: string): Promise<Vehiculo | null> {
    return  this.prisma.vehiculo.findUnique({where: { idUsuario_matricula: {idUsuario, matricula} } });


  }

  async listarDeUsuario(idUsuario: string): Promise<Vehiculo[]> {
    throw new Error('No implementado (HU12)');
  }

  async buscarPorId(id: string): Promise<Vehiculo | null> {
    throw new Error('No implementado (HU13)');
  }

  async actualizar(vehiculo: Vehiculo): Promise<Vehiculo> {
    throw new Error('No implementado (HU14)');
  }

  async eliminar(id: string): Promise<void> {
    throw new Error('No implementado (HU13)');
  }


}
