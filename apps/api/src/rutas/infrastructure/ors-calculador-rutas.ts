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

  async calcular(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): Promise<RutaCalculada> {
    // 3a · La petición
    const url = `${this.config.baseUrl}/v2/directions/${PERFILES[modo]}/geojson`;

    const respuesta = await fetch(url, {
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
      }),
    });

    // 3b · Si Openrouteservice responde con un error
    if (!respuesta.ok) {
      throw new RouteNotCalculableException();
    }

    // 3c · Leer la respuesta
    const datos = (await respuesta.json()) as RespuestaOrs;
    const primera = datos.features[0];

    if (!primera) {
      throw new RouteNotCalculableException();
    }

    // 3d · Traducir a nuestra RutaCalculada
    return {
      distanciaKm: Math.round(primera.properties.summary.distance / 10) / 100,   // metros → km con 2 decimales
      duracionMinutos: Math.round(primera.properties.summary.duration / 60),     // segundos → minutos enteros
      trayecto: primera.geometry,
    };
  }

  // HU18 · Varias rutas posibles entre los dos puntos
  async calcularAlternativas(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): Promise<RutaCalculada[]> {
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
            [origen.longitud, origen.latitud],
            [destino.longitud, destino.latitud],
          ],
          alternative_routes: { target_count: 3 },     // Hasta 3 rutas posibles
        }),
      });
    } catch {
      throw new APIConnectionException();              // Sin red: fetch no llega a responder, lanza
    }

    const datos = (await respuesta.json()) as RespuestaOrs;

    return datos.features.map((ruta) => ({
      distanciaKm: Math.round(ruta.properties.summary.distance / 10) / 100,
      duracionMinutos: Math.round(ruta.properties.summary.duration / 60),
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
