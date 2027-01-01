import { Module } from '@nestjs/common';
import type { PrismaClient } from '../generated/prisma/client.js';
import { PRISMA } from '../comun/prisma.module.js';
import { REGISTRO_PROCESOS, type RegistroProcesos } from '../procesos/application/ports/registro-procesos.js';
import { SesionService } from '../usuarios/application/sesion.service.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { VEHICULO_REPOSITORY, type VehiculoRepository } from './application/ports/vehiculo.repository.js';
import { VehiculosService } from './application/vehiculos.service.js';
import { PrismaVehiculoRepository } from './infrastructure/prisma-vehiculo.repository.js';
import { VehiculosController } from './vehiculos.controller.js';

@Module({
  controllers: [VehiculosController],
  imports: [UsuariosModule], // para poder usar SesionService
  providers: [
    { provide: VEHICULO_REPOSITORY, useFactory: (prisma: PrismaClient) => new PrismaVehiculoRepository(prisma), inject: [PRISMA] },
    {
      provide: VehiculosService,
      useFactory: (vehiculos: VehiculoRepository, sesion: SesionService, procesos: RegistroProcesos) =>
        new VehiculosService(vehiculos, sesion, procesos),
      inject: [VEHICULO_REPOSITORY, SesionService, REGISTRO_PROCESOS],
    },
  ],
  // Rutas y preferencias también leen vehículos
  exports: [VEHICULO_REPOSITORY],
})
export class VehiculosModule {}
