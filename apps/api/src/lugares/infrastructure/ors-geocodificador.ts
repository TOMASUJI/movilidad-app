// Adaptador OrsGeocodificador: implementa el puerto Geocodificador con el buscador de openrouteservice (Pelias)

// ###### BLOQUE 1 ###### Imports y configuración
import type { Geocodificador } from '../application/ports/geocodificador.js';
import type { DatosLugar } from '../domain/lugar.js';

export interface ConfiguracionGeocodificador {
  apiKey: string;   // La misma clave de openrouteservice (ORS_API_KEY)
  baseUrl: string;  // https://api.heigit.org/pelias/v1 en la app (ORS_GEOCODE_URL), https://geo.falso en la prueba
}

// ###### BLOQUE 2 ###### El adaptador
export class OrsGeocodificador implements Geocodificador {
  constructor(private readonly config: ConfiguracionGeocodificador) {}

  // HU07 · Topónimo → nombre y coordenadas, o null si no se encuentra
  async buscar(toponimo: string): Promise<DatosLugar | null> {
    throw new Error('No implementado (HU07)');
  }
}