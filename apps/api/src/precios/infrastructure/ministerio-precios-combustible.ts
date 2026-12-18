// El adaptador de los precios del ministerio
// Probado por la prueba con el mismo nombre

//###### BLOQUE 1 ######

import { APIConnectionException } from '../../rutas/domain/excepciones.js';
import type { PrecioMedio, PreciosCombustible, TipoCombustible } from '../application/ports/precios-combustible.js';    // Importamos los tres tipos del puerto

export interface ConfiguracionMinisterio {
  baseUrl: string;
  apiKey?: string;
}

const PRODUCTOS: Record<TipoCombustible, string> = {
  gasolina95: '10',
  gasoleoA: '6',
};


//###### BLOQUE 2 ######
// La petición al ministerio

export class MinisterioPreciosCombustible implements PreciosCombustible {
  constructor(private readonly config: ConfiguracionMinisterio) {}

  async precioMedio(combustible: TipoCombustible, idProvincia?: string): Promise<PrecioMedio> {
    // La URL
    const producto = PRODUCTOS[combustible];
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (this.config.apiKey) {
      headers['X-API-Key'] = this.config.apiKey;
    }

    const hoy = new Date().toISOString().slice(0, 10);
    const url = idProvincia
      ? `${this.config.baseUrl}/precios/medios/provincia/${encodeURIComponent(idProvincia)}?idFuelType=${producto}`
      : `${this.config.baseUrl}/precioMedioDiario?idFuelType=${producto}&fechaInicio=${hoy}&fechaFin=${hoy}`;

    let respuesta: Response;
    try {
      respuesta = await fetch(url, { headers });
    } catch {
      throw new APIConnectionException();
    }
    if (!respuesta.ok) {
      throw new APIConnectionException();
    }

    const datos = (await respuesta.json()) as RespuestaPrecioIl[];
    if (!Array.isArray(datos) || datos.length === 0) {
      throw new APIConnectionException();
    }

    const primero = datos[0];
    const valor = idProvincia ? primero.averagePrice : (primero.PrecioMedio ?? primero.precioMedio);
    const eurosPorLitro = typeof valor === 'number' ? valor : Number(valor);
    if (!Number.isFinite(eurosPorLitro) || eurosPorLitro <= 0) {
      throw new APIConnectionException();
    }

    return {
      combustible,
      idProvincia: idProvincia ?? null,
      eurosPorLitro: Math.round(eurosPorLitro * 1000) / 1000,
      gasolineras: datos.length,
      fecha: idProvincia
        ? String(primero.lastCalculated ?? primero.fecha ?? hoy)
        : String(primero.Fecha ?? primero.fecha ?? hoy),
    };
  }
}

interface RespuestaPrecioIl {
  averagePrice?: number | string;
  lastCalculated?: string;
  precioMedio?: number | string;
  PrecioMedio?: number | string;
  Fecha?: string;
  fecha?: string;
}
