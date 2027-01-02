// Adaptador de openrouteservice (Pelias) para el puerto BuscadorLugares.
// /search da varias sugerencias para un texto; /reverse da el nombre de unas coordenadas.

import type { BuscadorLugares } from '../application/ports/buscador-lugares.js';
import type { Coordenadas, DatosLugar } from '../domain/lugar.js';
import { GeocodingUnavailableException } from '../domain/excepciones.js';
import type { ConfiguracionGeocodificador } from './ors-geocodificador.js';

const MAXIMO_SUGERENCIAS = '5';

export class OrsBuscadorLugares implements BuscadorLugares {
  constructor(private readonly config: ConfiguracionGeocodificador) {}

  async sugerencias(texto: string): Promise<DatosLugar[]> {
    const datos = await this.pedir('search', {
      text: texto,
      size: MAXIMO_SUGERENCIAS,
      'boundary.country': 'ES', // Solo en España
      lang: 'es',
    });
    return datos.features.map((lugar) => {
      const [longitud, latitud] = lugar.geometry.coordinates; // El buscador da [longitud, latitud]
      return { nombre: lugar.properties.label, latitud, longitud };
    });
  }

  async nombreDe(coordenadas: Coordenadas): Promise<string | null> {
    const datos = await this.pedir('reverse', {
      'point.lat': String(coordenadas.latitud),
      'point.lon': String(coordenadas.longitud),
      size: '1',
      lang: 'es',
    });
    return datos.features[0]?.properties.label ?? null;
  }

  private async pedir(ruta: 'search' | 'reverse', parametros: Record<string, string>): Promise<RespuestaPelias> {
    const url = `${this.config.baseUrl}/${ruta}?${new URLSearchParams(parametros)}`;
    let respuesta: Response;
    try {
      respuesta = await fetch(url, { headers: { Authorization: this.config.apiKey } });
    } catch {
      throw new GeocodingUnavailableException(); // Sin red
    }
    if (!respuesta.ok) {
      throw new GeocodingUnavailableException(); // El buscador responde con un error (503, 401...)
    }
    return (await respuesta.json()) as RespuestaPelias;
  }
}

interface RespuestaPelias {
  features: {
    geometry: { coordinates: [number, number] };
    properties: { label: string };
  }[];
}
