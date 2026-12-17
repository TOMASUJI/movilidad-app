// Adaptador OrsCalculadorRutas: implementa el puerto CalculadorRutas llamando a Openrouteservice por HTTP

// ###### BLOQUE 1 ###### Imports y configuración
import type { CalculadorRutas } from '../application/ports/calculadora-rutas.js';
import type { Coordenadas } from '../../lugares/domain/lugar.js';
import type { LineaRuta, ModoTransporte, RutaCalculada } from '../domain/ruta.js';
import { APIConnectionException, RouteNotCalculableException } from '../domain/excepciones.js';

export interface ConfiguracionOrs {
  apiKey: string;   // Sale del .env (ORS_API_KEY), nunca escrita en el código
  baseUrl: string;  // https://api.openrouteservice.org en la app, https://ors.falso en la prueba
}

// ###### BLOQUE 2 ###### Qué perfil de Openrouteservice corresponde a cada modo
const PERFILES: Record<ModoTransporte, string> = {
  COCHE: 'driving-car',
  BICICLETA: 'cycling-regular',
  A_PIE: 'foot-walking',
};

// ###### BLOQUE 3 ###### El adaptador
export class OrsCalculadorRutas implements CalculadorRutas {
  constructor(private readonly config: ConfiguracionOrs) {}

  // HU15 · La ruta que recomienda Openrouteservice
  async calcular(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): Promise<RutaCalculada> {
    const [ruta] = await this.pedirRutas(origen, destino, modo, false);
    return ruta;
  }

  // HU18 · Varias rutas posibles entre los dos puntos
  async calcularAlternativas(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): Promise<RutaCalculada[]> {
    return this.pedirRutas(origen, destino, modo, true);
  }

  // Lo común a los dos: la petición, los errores y la traducción
  private async pedirRutas(
    origen: Coordenadas,
    destino: Coordenadas,
    modo: ModoTransporte,
    alternativas: boolean,
  ): Promise<RutaCalculada[]> {
    const url = `${this.config.baseUrl}/v2/directions/${PERFILES[modo]}/geojson`;

    let respuesta: Response;
    try {
      respuesta = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: this.config.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          coordinates: [
            [origen.longitud, origen.latitud],     // Openrouteservice pide [longitud, latitud]
            [destino.longitud, destino.latitud],
          ],
          ...(alternativas ? { alternative_routes: { target_count: 3 } } : {}),   // Hasta 3 rutas posibles
        }),
      });
    } catch {
      throw new APIConnectionException();              // Sin red: fetch no llega a responder, lanza
    }

    if (!respuesta.ok) {
      throw new RouteNotCalculableException();         // Openrouteservice responde, pero con un error
    }

    const datos = (await respuesta.json()) as RespuestaOrs;
    if (datos.features.length === 0) {
      throw new RouteNotCalculableException();         // Responde bien, pero sin ninguna ruta
    }

    return datos.features.map((ruta) => ({
      distanciaKm: Math.round(ruta.properties.summary.distance / 10) / 100,   // metros → km con 2 decimales
      duracionMinutos: Math.round(ruta.properties.summary.duration / 60),     // segundos → minutos enteros
      trayecto: ruta.geometry,
    }));
  }
}

// ###### BLOQUE 4 ###### La forma del JSON que devuelve Openrouteservice (solo lo que usamos)
interface RespuestaOrs {
  features: {
    geometry: LineaRuta;
    properties: { summary: { distance: number; duration: number } };
  }[];
}
