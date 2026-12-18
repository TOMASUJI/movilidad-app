// Adaptador OrsGeocodificador: implementa el puerto Geocodificador con el buscador de openrouteservice (Pelias)

// ###### BLOQUE 1 ###### Imports y configuración
import type { Geocodificador } from '../application/ports/geocodificador.js';
import type { DatosLugar } from '../domain/lugar.js';
import { GeocodingUnavailableException } from '../domain/excepciones.js';


export interface ConfiguracionGeocodificador {
  apiKey: string;   // La misma clave de openrouteservice (ORS_API_KEY)
  baseUrl: string;  // https://api.heigit.org/pelias/v1 en la app (ORS_GEOCODE_URL), https://geo.falso en la prueba
}

// ###### BLOQUE 2 ###### El adaptador
export class OrsGeocodificador implements Geocodificador {
  constructor(private readonly config: ConfiguracionGeocodificador) {}

  // HU07 · Topónimo → nombre y coordenadas, o null si no se encuentra
  async buscar(toponimo: string): Promise<DatosLugar | null> {
    const parametros = new URLSearchParams({
      text: toponimo,
      size: '1',                    // Solo el mejor resultado
      'boundary.country': 'ES',     // Solo en España
      lang: 'es',                   // Nombres en español
    });
    const url = `${this.config.baseUrl}/search?${parametros}`;

    let respuesta: Response;
    try {
      respuesta = await fetch(url, { headers: { Authorization: this.config.apiKey } });
    } catch {
      throw new GeocodingUnavailableException();   // Sin red: fetch no llega a responder, lanza
    }
    if (!respuesta.ok) {
      throw new GeocodingUnavailableException();   // El buscador responde, pero con un error (503, 401…)
    }
    if (!respuesta.ok) {
      throw new GeocodingUnavailableException();   // El buscador responde, pero con un error (503, 401…)
    }

    const datos = (await respuesta.json()) as RespuestaGeocodificador;
    const primero = datos.features[0];
    if (!primero || primero.properties.match_type === 'fallback') {
      return null;                  // No encontrado, o solo algo aproximado: no lo damos por bueno
    }

    const [longitud, latitud] = primero.geometry.coordinates;   // El buscador da [longitud, latitud]
    return { nombre: primero.properties.label, latitud, longitud };
  }
}
// ###### BLOQUE 3 ###### La forma del JSON que devuelve el buscador (solo lo que usamos)
interface RespuestaGeocodificador {
  features: {
    geometry: { coordinates: [number, number] };
    properties: { label: string; match_type: string };
  }[];
}