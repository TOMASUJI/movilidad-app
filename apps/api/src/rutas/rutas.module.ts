// Rutas necesita piezas de casi todos los demás módulos, por eso importamos 4.
// En este archivo se ven casi todos los patrones:
/*
RutasService
 ├─ RUTA_REPOSITORY    → PrismaRutaRepository             (Repository + Adapter)
 ├─ CALCULADOR_RUTAS   → Proxy(OrsCalculadorRutas)        (Proxy + Adapter)
 └─ FabricaEstrategia  → crea CosteCombustion/Eléctrico/… (Simple Factory + Strategy)
*/


import { Module } from '@nestjs/common';
import type { PrismaClient } from '../generated/prisma/client.js';
import { PRISMA } from '../comun/prisma.module.js';
import { GEOCODIFICADOR, type Geocodificador } from '../lugares/application/ports/geocodificador.js';
import { LUGAR_REPOSITORY, type LugarRepository } from '../lugares/application/ports/lugar.repository.js';
import { LugaresModule } from '../lugares/lugares.module.js';
import { PRECIOS_COMBUSTIBLE, type PreciosCombustible } from '../precios/application/ports/precios-combustible.js';
import { PRECIOS_ELECTRICIDAD, type PreciosElectricidad } from '../precios/application/ports/precios-electricidad.js';
import { PreciosModule } from '../precios/precios.module.js';
import { SesionService } from '../usuarios/application/sesion.service.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { VEHICULO_REPOSITORY, type VehiculoRepository } from '../vehiculos/application/ports/vehiculo.repository.js';
import { VehiculosModule } from '../vehiculos/vehiculos.module.js';
import { FabricaEstrategiaCoste } from './application/coste/fabrica-estrategia-coste.js';
import { CALCULADOR_RUTAS, type CalculadorRutas } from './application/ports/calculadora-rutas.js';
import { RUTA_REPOSITORY, type RutaRepository } from './application/ports/ruta.repository.js';
import { ProxyCalculadorRutas } from './application/proxy-calculador-rutas.js';
import { RutasService } from './application/rutas.service.js';
import { OrsCalculadorRutas } from './infrastructure/ors-calculador-rutas.js';
import { PrismaRutaRepository } from './infrastructure/prisma-ruta.repository.js';
import { RutasController } from './rutas.controller.js';

@Module({
  controllers: [RutasController],
  imports: [UsuariosModule, VehiculosModule, LugaresModule, PreciosModule],
  providers: [
    { provide: RUTA_REPOSITORY, useFactory: (prisma: PrismaClient) => new PrismaRutaRepository(prisma), inject: [PRISMA] },
    {
      // Proxy: openrouteservice con caché de rutas
      provide: CALCULADOR_RUTAS,
      useFactory: () =>
        new ProxyCalculadorRutas(
          new OrsCalculadorRutas({ apiKey: process.env['ORS_API_KEY'] ?? '', baseUrl: process.env['ORS_BASE_URL'] ?? '' }),
        ),
    },
    {
      // Simple Factory: crea la Strategy de coste según el modo y el vehículo
      provide: FabricaEstrategiaCoste,
      useFactory: (combustible: PreciosCombustible, electricidad: PreciosElectricidad) =>
        new FabricaEstrategiaCoste(combustible, electricidad),
      inject: [PRECIOS_COMBUSTIBLE, PRECIOS_ELECTRICIDAD],
    },
    {
      provide: RutasService,
      useFactory: (
        rutas: RutaRepository,
        sesion: SesionService,
        calculador: CalculadorRutas,
        fabrica: FabricaEstrategiaCoste,
        vehiculos: VehiculoRepository,
        lugares: LugarRepository,
        geocodificador: Geocodificador,
      ) => new RutasService(rutas, sesion, calculador, fabrica, vehiculos, lugares, geocodificador),
      inject: [RUTA_REPOSITORY, SesionService, CALCULADOR_RUTAS, FabricaEstrategiaCoste, VEHICULO_REPOSITORY, LUGAR_REPOSITORY, GEOCODIFICADOR],
    },
  ],
})
export class RutasModule {}
