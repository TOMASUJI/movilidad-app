//Igual que los demás modules, lo nuevo es el uso de Proxy


import { Module } from '@nestjs/common';
import type { PrismaClient } from '../generated/prisma/client.js';
import { PRISMA } from '../comun/prisma.module.js';
import { REGISTRO_PROCESOS, type RegistroProcesos } from '../procesos/application/ports/registro-procesos.js';
import { SesionService } from '../usuarios/application/sesion.service.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { LugaresService } from './application/lugares.service.js';
import { GEOCODIFICADOR, type Geocodificador } from './application/ports/geocodificador.js';
import { LUGAR_REPOSITORY, type LugarRepository } from './application/ports/lugar.repository.js';
import { ProxyGeocodificador } from './application/proxy-geocodificador.js';
import { OrsGeocodificador } from './infrastructure/ors-geocodificador.js';
import { PrismaLugarRepository } from './infrastructure/prisma-lugar.repository.js';
import { LugaresController } from './lugares.controller.js';

@Module({
  imports: [UsuariosModule],
  controllers: [LugaresController],
  providers: [
    { provide: LUGAR_REPOSITORY, useFactory: (prisma: PrismaClient) => new PrismaLugarRepository(prisma), inject: [PRISMA] },
    {
      // Patrón Proxy: el geocodificador real de openrouteservice, envuelto en su caché
      provide: GEOCODIFICADOR,
      useFactory: () =>
        new ProxyGeocodificador(
          new OrsGeocodificador({ apiKey: process.env['ORS_API_KEY'] ?? '', baseUrl: process.env['ORS_GEOCODE_URL'] ?? '' }),
        ),
    },
    {
      provide: LugaresService,
      useFactory: (lugares: LugarRepository, sesion: SesionService, geocodificador: Geocodificador, procesos: RegistroProcesos) =>
        new LugaresService(lugares, sesion, geocodificador, procesos),
      inject: [LUGAR_REPOSITORY, SesionService, GEOCODIFICADOR, REGISTRO_PROCESOS],
    },
  ],
  // Rutas necesita los lugares (origen y destino) y el geocodificador
  exports: [LUGAR_REPOSITORY, GEOCODIFICADOR],
})
export class LugaresModule {}
