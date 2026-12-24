import { describe, expect, it, vi } from 'vitest';
import type { PrecioMedio, PreciosCombustible } from './ports/precios-combustible.js';
import { ProxyPreciosCombustible } from './proxy-precios-combustible.js';

const precio: PrecioMedio = {
  combustible: 'gasolina95',
  idProvincia: null,
  eurosPorLitro: 1.5,
  gasolineras: 10,
  fecha: '2026-12-21',
};

describe('ProxyPreciosCombustible', () => {
  it('renueva bajo demanda en el siguiente límite de media hora', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-21T12:17:00.000Z'));
      const precioMedio = vi.fn().mockResolvedValue(precio);
      const proveedor: PreciosCombustible = { precioMedio };
      const proxy = new ProxyPreciosCombustible(proveedor);

      await expect(proxy.precioMedio('gasolina95')).resolves.toEqual(precio);

      await vi.advanceTimersByTimeAsync(13 * 60 * 1000 - 1);
      await expect(proxy.precioMedio('gasolina95')).resolves.toEqual(precio);
      expect(precioMedio).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1);
      expect(precioMedio).toHaveBeenCalledTimes(1);
      await proxy.precioMedio('gasolina95');
      expect(precioMedio).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(30 * 60 * 1000 - 1);
      await proxy.precioMedio('gasolina95');
      expect(precioMedio).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(1);
      await proxy.precioMedio('gasolina95');
      expect(precioMedio).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('mantiene precios independientes y comparte solicitudes concurrentes', async () => {
    let resolver: ((resultado: PrecioMedio) => void) | undefined;
    const precioMedio = vi.fn((combustible) => {
      if (combustible === 'gasoleoA') {
        return Promise.resolve({ ...precio, combustible });
      }
      return new Promise<PrecioMedio>((resolve) => {
        resolver = resolve;
      });
    });
    const proveedor: PreciosCombustible = { precioMedio };
    const proxy = new ProxyPreciosCombustible(proveedor);

    const primera = proxy.precioMedio('gasolina95');
    const concurrente = proxy.precioMedio('gasolina95');
    expect(precioMedio).toHaveBeenCalledTimes(1);
    resolver?.(precio);
    await expect(Promise.all([primera, concurrente])).resolves.toEqual([precio, precio]);

    await proxy.precioMedio('gasoleoA');
    expect(precioMedio).toHaveBeenCalledTimes(2);
  });
});
