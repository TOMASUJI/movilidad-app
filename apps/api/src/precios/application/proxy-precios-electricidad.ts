// Proxy del puerto PreciosElectricidad: guarda el precio de cada día para no volver a pedírselo a REE.
// El precio PVPC de un día se publica la tarde anterior y ya no cambia, así que no caduca.

import type { PrecioElectricidad, PreciosElectricidad } from './ports/precios-electricidad.js';

export class ProxyPreciosElectricidad implements PreciosElectricidad {
  private readonly cache = new Map<string, Promise<PrecioElectricidad>>();   // fecha → precio (o la petición en curso)

  constructor(private readonly proveedor: PreciosElectricidad) {}

  precioMedio(fecha: string): Promise<PrecioElectricidad> {
    // 1. Si ya lo tenemos (o ya se está pidiendo), devolvemos lo guardado sin llamar a REE
    const guardado = this.cache.get(fecha);
    if (guardado) {
      return guardado;
    }

    // 2. Si no, se lo pedimos a REE. Si falla, lo quitamos de la caché para que el siguiente intento vuelva a preguntar
    const peticion = this.proveedor.precioMedio(fecha).catch((error: unknown) => {
      this.cache.delete(fecha);
      throw error;
    });

    this.cache.set(fecha, peticion);
    return peticion;
  }
}
