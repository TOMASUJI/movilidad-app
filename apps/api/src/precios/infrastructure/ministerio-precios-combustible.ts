import type {
  PrecioMedio,
  PreciosCombustible,
  TipoCombustible,
} from '../application/ports/precios-combustible.js';

export interface ConfiguracionMinisterio {
  baseUrl: string;
}

export class MinisterioPreciosCombustible implements PreciosCombustible {
  constructor(private readonly config: ConfiguracionMinisterio) {}

  async precioMedio(combustible: TipoCombustible, idProvincia: string): Promise<PrecioMedio> {
    throw new Error('No implementado (HU16)');
  }
}
