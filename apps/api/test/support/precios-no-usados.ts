import type { PreciosCombustible } from '../../src/precios/application/ports/precios-combustible.js';
import type { PreciosElectricidad } from '../../src/precios/application/ports/precios-electricidad.js';

export const preciosCombustibleNoUsados: PreciosCombustible = {
  async precioMedio() {
    throw new Error('Esta prueba no debe consultar precios de combustible');
  },
};

export const preciosElectricidadNoUsados: PreciosElectricidad = {
  async precioMedio() {
    throw new Error('Esta prueba no debe consultar precios de electricidad');
  },
};
