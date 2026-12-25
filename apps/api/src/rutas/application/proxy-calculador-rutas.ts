// Proxy del puerto CalculadorRutas: recuerda las rutas que ya ha calculado openrouteservice.
// openrouteservice no tiene en cuenta el tráfico, así que la misma consulta da siempre la misma ruta: no caduca.

import type { Coordenadas } from '../../lugares/domain/lugar.js';
import type { ModoTransporte, RutaCalculada } from '../domain/ruta.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';

export class ProxyCalculadorRutas implements CalculadorRutas {
  private readonly rutas = new Map<string, Promise<RutaCalculada>>();          // consulta → ruta única
  private readonly alternativas = new Map<string, Promise<RutaCalculada[]>>(); // consulta → rutas posibles

  constructor(private readonly proveedor: CalculadorRutas) {}

  calcular(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): Promise<RutaCalculada> {
    return this.memorizar(this.rutas, clave(origen, destino, modo), () =>
      this.proveedor.calcular(origen, destino, modo),
    );
  }

  calcularAlternativas(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): Promise<RutaCalculada[]> {
    return this.memorizar(this.alternativas, clave(origen, destino, modo), () =>
      this.proveedor.calcularAlternativas(origen, destino, modo),
    );
  }

  // Lo mismo que en los otros proxies, pero genérico para servir a los dos métodos
  private memorizar<T>(cache: Map<string, Promise<T>>, clave: string, pedir: () => Promise<T>): Promise<T> {
    const guardado = cache.get(clave);
    if (guardado) {
      return guardado;
    }

    const peticion = pedir().catch((error: unknown) => {
      cache.delete(clave);
      throw error;
    });

    cache.set(clave, peticion);
    return peticion;
  }
}

// La clave de una consulta: solo las coordenadas y el modo, en un orden fijo
function clave(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): string {
  return JSON.stringify([origen.latitud, origen.longitud, destino.latitud, destino.longitud, modo]);
}
