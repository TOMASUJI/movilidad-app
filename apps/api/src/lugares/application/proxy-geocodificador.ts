// Proxy del puerto Geocodificador: recuerda qué devolvió openrouteservice para cada topónimo.
// Un topónimo siempre se resuelve igual, así que no caduca. Ahorra llamadas del límite diario de la API.

import type { DatosLugar } from '../domain/lugar.js';
import type { Geocodificador } from './ports/geocodificador.js';

export class ProxyGeocodificador implements Geocodificador {
  private readonly cache = new Map<string, Promise<DatosLugar | null>>();   // topónimo normalizado → resultado (o la búsqueda en curso)

  constructor(private readonly proveedor: Geocodificador) {}

  buscar(toponimo: string): Promise<DatosLugar | null> {
    const clave = toponimo.trim().toLowerCase();

    const guardado = this.cache.get(clave);
    if (guardado) {
      return guardado;
    }

    const busqueda = this.proveedor.buscar(toponimo).catch((error: unknown) => {
      this.cache.delete(clave);
      throw error;
    });

    this.cache.set(clave, busqueda);
    return busqueda;
  }
}
