import { describe, expect, it, vi } from 'vitest';
import type { PrecioElectricidad, PreciosElectricidad } from './ports/precios-electricidad.js';
import { ProxyPreciosElectricidad } from './proxy-precios-electricidad.js';
import { APIConnectionException } from '../../rutas/domain/excepciones.js';

const precioDel = (fecha: string): PrecioElectricidad => ({ fecha, eurosPorKwh: 0.1848, horas: 24 });


describe('ProxyPreciosElectricidad', () => {
  it('pide el precio de un día a REE solo la primera vez', async () => {
    const precioMedio = vi.fn((fecha: string) => Promise.resolve(precioDel(fecha)));
    const proxy = new ProxyPreciosElectricidad({ precioMedio });

    const primera = await proxy.precioMedio('2026-12-25');
    const segunda = await proxy.precioMedio('2026-12-25');

    expect(primera).toEqual(precioDel('2026-12-25'));
    expect(segunda).toEqual(primera);
    expect(precioMedio).toHaveBeenCalledTimes(1);
  });

  it('pide a REE otra vez si la fecha es distinta', async () => {
    const precioMedio = vi.fn((fecha: string) => Promise.resolve(precioDel(fecha)));
    const proxy = new ProxyPreciosElectricidad({ precioMedio });

    await proxy.precioMedio('2026-12-25');
    await proxy.precioMedio('2026-12-26');

    expect(precioMedio).toHaveBeenCalledTimes(2);
  });

  it('si llegan dos peticiones a la vez del mismo día, hace una sola llamada a REE', async () => {
    const precioMedio = vi.fn((fecha: string) => Promise.resolve(precioDel(fecha)));
    const proxy = new ProxyPreciosElectricidad({ precioMedio });

    const [a, b] = await Promise.all([proxy.precioMedio('2026-12-25'), proxy.precioMedio('2026-12-25')]);

    expect(a).toEqual(b);
    expect(precioMedio).toHaveBeenCalledTimes(1);
  });

  it('no guarda los errores: si REE falla, el siguiente intento vuelve a preguntar', async () => {
    const precioMedio = vi
      .fn<PreciosElectricidad['precioMedio']>()
      .mockRejectedValueOnce(new APIConnectionException())
      .mockImplementation((fecha) => Promise.resolve(precioDel(fecha)));
    const proxy = new ProxyPreciosElectricidad({ precioMedio });

    await expect(proxy.precioMedio('2026-12-25')).rejects.toThrow(APIConnectionException);
    await expect(proxy.precioMedio('2026-12-25')).resolves.toEqual(precioDel('2026-12-25'));
    expect(precioMedio).toHaveBeenCalledTimes(2);
  });
});
