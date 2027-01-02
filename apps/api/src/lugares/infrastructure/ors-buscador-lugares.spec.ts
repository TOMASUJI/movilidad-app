// Prueba unitaria del adaptador OrsBuscadorLugares, con openrouteservice simulado
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrsBuscadorLugares } from './ors-buscador-lugares.js';
import { GeocodingUnavailableException } from '../domain/excepciones.js';

// Copias reducidas de respuestas reales de Pelias
const dosResultados = {
  features: [
    { geometry: { coordinates: [-0.0513, 39.9864] }, properties: { label: 'Castelló de la Plana, CV, España' } },
    { geometry: { coordinates: [-0.2, 40.2] }, properties: { label: 'Castellón, España' } },
  ],
};
const unaCalle = {
  features: [{ geometry: { coordinates: [-0.1014, 39.9378] }, properties: { label: 'Calle Mayor 12, Vila-real, España' } }],
};

describe('OrsBuscadorLugares', () => {
  const buscador = new OrsBuscadorLugares({ apiKey: 'clave-de-prueba', baseUrl: 'https://geo.falso' });

  function responder(cuerpo: unknown, status = 200) {
    const fetchFalso = vi.fn().mockResolvedValue(new Response(JSON.stringify(cuerpo), { status }));
    vi.stubGlobal('fetch', fetchFalso);
    return fetchFalso;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('da varias sugerencias para un texto, con nombre y coordenadas', async () => {
    const fetchFalso = responder(dosResultados);

    const sugerencias = await buscador.sugerencias('Castellón');

    expect(sugerencias).toEqual([
      { nombre: 'Castelló de la Plana, CV, España', latitud: 39.9864, longitud: -0.0513 },
      { nombre: 'Castellón, España', latitud: 40.2, longitud: -0.2 },
    ]);
    const peticion = new URL(fetchFalso.mock.calls[0][0]);
    expect(peticion.pathname).toBe('/search');
    expect(peticion.searchParams.get('text')).toBe('Castellón');
    expect(peticion.searchParams.get('size')).toBe('5');
  });

  it('da el nombre del sitio de unas coordenadas', async () => {
    const fetchFalso = responder(unaCalle);

    expect(await buscador.nombreDe({ latitud: 39.9378, longitud: -0.1014 })).toBe('Calle Mayor 12, Vila-real, España');
    const peticion = new URL(fetchFalso.mock.calls[0][0]);
    expect(peticion.pathname).toBe('/reverse');
    expect(peticion.searchParams.get('point.lat')).toBe('39.9378');
  });

  it('si no sabe cómo se llama el punto, devuelve null', async () => {
    responder({ features: [] });

    expect(await buscador.nombreDe({ latitud: 0, longitud: 0 })).toBeNull();
  });

  it('si el buscador falla, lanza GeocodingUnavailableException', async () => {
    responder({ error: 'Service Unavailable' }, 503);

    await expect(buscador.sugerencias('Castellón')).rejects.toThrow(GeocodingUnavailableException);
  });
});
