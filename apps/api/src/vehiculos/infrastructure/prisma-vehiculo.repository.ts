// Adaptador del puerto VehiculoRepository: guarda y lee vehículos en PostgreSQL usando Prisma.
// De momento es un ESQUELETO: cada historia implementará el método que necesite (ATDD).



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
    return this.prisma.vehiculo.findMany({where: {idUsuario}, orderBy: [{ favorito: 'desc'}]});
  }

  async buscarPorId(id: string): Promise<Vehiculo | null> {
<<<<<<< HEAD
    return this.prisma.vehiculo.findUnique({ where: { id }});
=======
    return this.prisma.vehiculo.findUnique({ where: { id } });
>>>>>>> it-01
  }

  async actualizar(vehiculo: Vehiculo): Promise<Vehiculo> {
    return this.prisma.vehiculo.update({
      where: { id: vehiculo.id },
      data: {
        marca: vehiculo.marca,
        modelo: vehiculo.modelo,
        motor: vehiculo.motor,
        tipoMotor: vehiculo.tipoMotor,
        consumo: vehiculo.consumo,
        favorito: vehiculo.favorito,
      },
    });
  }

  async eliminar(id: string): Promise<void> {
    await this.prisma.vehiculo.delete({ where: { id } });
  }


}
