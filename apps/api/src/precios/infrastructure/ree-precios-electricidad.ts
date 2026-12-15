import type {
  PrecioElectricidad,
  PreciosElectricidad,
} from '../application/ports/precios-electricidad.js';

export interface ConfiguracionRee {
  baseUrl: string;
}

export class ReePreciosElectricidad implements PreciosElectricidad {
  constructor(private readonly config: ConfiguracionRee) {}

  async precioMedio(fecha: string): Promise<PrecioElectricidad> {
    throw new Error('No implementado (HU16)');
  }
}
