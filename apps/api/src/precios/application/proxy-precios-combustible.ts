import type {
  PrecioMedio,
  PreciosCombustible,
  TipoCombustible,
} from './ports/precios-combustible.js';

const INTERVALO_CACHE_MS = 30 * 60 * 1000;

export class ProxyPreciosCombustible implements PreciosCombustible {
  private readonly cache = new Map<string, { precio: PrecioMedio; caducaEn: number }>();
  private readonly solicitudesEnCurso = new Map<string, Promise<PrecioMedio>>();

  constructor(private readonly proveedor: PreciosCombustible) {}

  async precioMedio(
    combustible: TipoCombustible,
    idProvincia?: string,
  ): Promise<PrecioMedio> {
    const clave = JSON.stringify([combustible, idProvincia ?? null]);
    const ahora = Date.now();
    const guardado = this.cache.get(clave);

    if (guardado && guardado.caducaEn > ahora) {
      return guardado.precio;
    }

    const solicitudExistente = this.solicitudesEnCurso.get(clave);
    if (solicitudExistente) {
      return solicitudExistente;
    }

    const solicitud = this.proveedor
      .precioMedio(combustible, idProvincia)
      .then((precio) => {
        const ahora = Date.now();
        this.cache.set(clave, {
          precio,
          caducaEn: (Math.floor(ahora / INTERVALO_CACHE_MS) + 1) * INTERVALO_CACHE_MS,
        });
        return precio;
      })
      .finally(() => {
        this.solicitudesEnCurso.delete(clave);
      });

    this.solicitudesEnCurso.set(clave, solicitud);
    return solicitud;
  }
}
