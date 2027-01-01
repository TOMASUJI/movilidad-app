// Conecta los dos adaptadores de precios, el del Ministerio (combustible) y el de REE (luz)
// El combustible va sin proxy a proposito, FabricaEstrategiaCoste ya lo envuelve.


import { Module } from '@nestjs/common';
import { PRECIOS_COMBUSTIBLE } from './application/ports/precios-combustible.js';
import { PRECIOS_ELECTRICIDAD } from './application/ports/precios-electricidad.js';
import { ProxyPreciosElectricidad } from './application/proxy-precios-electricidad.js';
import { MinisterioPreciosCombustible } from './infrastructure/ministerio-precios-combustible.js';
import { ReePreciosElectricidad } from './infrastructure/ree-precios-electricidad.js';

// APIs públicas: no necesitan clave, así que sus direcciones pueden ir en el código
const URL_MINISTERIO =
  'https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/EstacionesTerrestres/';
const URL_REE = 'https://apidatos.ree.es';

@Module({
  providers: [
    // Sin proxy aquí: FabricaEstrategiaCoste ya envuelve el de combustible en ProxyPreciosCombustible
    { provide: PRECIOS_COMBUSTIBLE, useFactory: () => new MinisterioPreciosCombustible({ baseUrl: URL_MINISTERIO }) },
    {
      provide: PRECIOS_ELECTRICIDAD,
      useFactory: () => new ProxyPreciosElectricidad(new ReePreciosElectricidad({ baseUrl: URL_REE })),
    },
  ],
  exports: [PRECIOS_COMBUSTIBLE, PRECIOS_ELECTRICIDAD],
})
export class PreciosModule {}
