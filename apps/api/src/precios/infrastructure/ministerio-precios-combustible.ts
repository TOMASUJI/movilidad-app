// El adaptador de los precios del ministerio
// Probado por la prueba con el mismo nombre

//###### BLOQUE 1 ######

import { APIConnectionException } from '../../rutas/domain/excepciones.js';
import type { PrecioMedio, PreciosCombustible, TipoCombustible } from '../application/ports/precios-combustible.js';    // Importamos los tres tipos del puerto

export interface ConfiguracionMinisterio {                                                                              // Tiene solo la dirección base, sin api, ya que es pública
  baseUrl: string;
}

const PRODUCTOS: Record<TipoCombustible, string> = {                                                                    // Tabla que traduce nuestros nombres a los del ministerio
  gasolina95: '1',
  gasoleoA: '4',
};


//###### BLOQUE 2 ######
// La petición al ministerio

export class MinisterioPreciosCombustible implements PreciosCombustible {
  constructor(private readonly config: ConfiguracionMinisterio) {}

  async precioMedio(combustible: TipoCombustible, idProvincia?: string): Promise<PrecioMedio> {
    const producto = PRODUCTOS[combustible];
    const baseUrl = this.config.baseUrl.replace(/\/+$/, '');
    const url = idProvincia
      ? `${baseUrl}/FiltroProvinciaProducto/${encodeURIComponent(idProvincia)}/${producto}`
      : `${baseUrl}/FiltroProducto/${producto}`;

    let respuesta: Response;
    try {
      respuesta = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      console.error('Fallo de red llamando al Ministerio:', url, error, (error as Error & { cause?: unknown }).cause);
      throw new APIConnectionException();
    }

    if (!respuesta.ok) {
      console.error('Ministerio respondió con status', respuesta.status);
      throw new APIConnectionException();
    }

    let datos: RespuestaMinisterio;
    try {
      datos = (await respuesta.json()) as RespuestaMinisterio;
    } catch {
      throw new APIConnectionException();
    }
    if (!Array.isArray(datos.ListaEESSPrecio)) {
      throw new APIConnectionException();
    }

    const precios = datos.ListaEESSPrecio
      .map((gasolinera) => gasolinera.PrecioProducto.trim())
      .filter((precio) => precio !== '')
      .map((precio) => Number(precio.replace(',', '.')))
      .filter((precio) => Number.isFinite(precio) && precio > 0);

    if (precios.length === 0) {
      throw new APIConnectionException();
    }

    const media = precios.reduce((suma, precio) => suma + precio, 0) / precios.length;

    return {
      combustible,
      idProvincia: idProvincia ?? null,
      eurosPorLitro: Math.round(media * 1000) / 1000,
      gasolineras: precios.length,
      fecha: datos.Fecha,
    };
  }
}

interface RespuestaMinisterio {                             // Describe la parte del JSON que usamos: la fecha y, de cada gasolinera, solo su precio
  Fecha: string;
  ListaEESSPrecio: { PrecioProducto: string }[];
}
