// ###### BLOQUE 1 ###### Imports
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MinisterioPreciosCombustible } from './ministerio-precios-combustible.js';
import { APIConnectionException } from '../../rutas/domain/excepciones.js';

describe('MinisterioPreciosCombustible (Precioil.es)', () => {
  const precios = new MinisterioPreciosCombustible({
    baseUrl: 'https://precioil.falso',
    apiKey: 'clave-prueba',
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('consulta el precio medio provincial de gasolina 95', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(Response.json([
      {
        idProvincia: 12,
        fuelTypeName: 'Gasolina 95 E5',
        averagePrice: '1.445',
        lastCalculated: '2026-12-18T11:20:03.000Z',
      },
    ]));
    vi.stubGlobal('fetch', fetchFalso);

    const resultado = await precios.precioMedio('gasolina95', '12');

    expect(fetchFalso).toHaveBeenCalledWith(
      'https://precioil.falso/precios/medios/provincia/12?idFuelType=10',
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: 'application/json',
          'X-API-Key': 'clave-prueba',
        }),
      }),
    );
    expect(resultado).toEqual({
      combustible: 'gasolina95',
      idProvincia: '12',
      eurosPorLitro: 1.445,
      gasolineras: 1,
      fecha: '2026-12-18T11:20:03.000Z',
    });
  });

  it('consulta el precio medio nacional del dia actual sin provincia', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(Response.json([
      { Fecha: '2026-12-18', idFuelType: 10, PrecioMedio: 1.4358 },
    ]));
    vi.stubGlobal('fetch', fetchFalso);

    const resultado = await precios.precioMedio('gasolina95');

    expect(fetchFalso.mock.calls[0][0]).toMatch(
      /^https:\/\/precioil\.falso\/precioMedioDiario\?idFuelType=10&fechaInicio=\d{4}-\d{2}-\d{2}&fechaFin=\d{4}-\d{2}-\d{2}$/,
    );
    expect(resultado.idProvincia).toBeNull();
    expect(resultado.eurosPorLitro).toBe(1.436);
  });

  it.each([
    ['gasolina95', '10'],
    ['gasoleoA', '6'],
  ] as const)('usa el id de Precioil %s -> %s', async (combustible, idFuelType) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([
      { idProvincia: 12, averagePrice: '1.500', lastCalculated: '2026-12-18T11:20:03Z' },
    ])));

    await precios.precioMedio(combustible, '12');

    expect(vi.mocked(fetch).mock.calls[0][0]).toContain(`idFuelType=${idFuelType}`);
  });

  it('lanza APIConnectionException si Precioil falla', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response('Servicio no disponible', { status: 503 }),
    ));

    await expect(precios.precioMedio('gasolina95', '12'))
      .rejects.toThrow(APIConnectionException);
  });

  it('lanza APIConnectionException si no hay precio', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])));

    await expect(precios.precioMedio('gasolina95', '12'))
      .rejects.toThrow(APIConnectionException);
  });

  it('lanza APIConnectionException si la red falla', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('red')));

    await expect(precios.precioMedio('gasolina95', '12'))
      .rejects.toThrow(APIConnectionException);
  });
});
