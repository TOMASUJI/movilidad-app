// Prueba unitaria del adaptador OrsGeocodificador, con openrouteservice simulado

// ###### BLOQUE 1 ###### Imports
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrsGeocodificador } from './ors-geocodificador.js';
import { GeocodingUnavailableException } from '../domain/excepciones.js';

// ###### BLOQUE 2 ###### Lo que devolvería el buscador (copias reducidas de respuestas reales)
// Encuentra el sitio pedido: coincidencia exacta
const respuestaEncontrado = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-3.702205, 40.417214] },   // [longitud, latitud]
      properties: { label: 'Calle de Alcalá 1, Madrid, España', match_type: 'exact', confidence: 1 },
    },
  ],
};

// No encuentra el sitio y se conforma con algo más general: coincidencia "fallback"
const respuestaAproximada = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-3.669245, 40.429913] },
      properties: { label: 'Madrid, España', match_type: 'fallback', confidence: 0.6 },
    },
  ],
};

// No encuentra nada
const respuestaVacia = { type: 'FeatureCollection', features: [] };

// ###### BLOQUE 3 ###### Preparación
describe('OrsGeocodificador', () => {
  const geocodificador = new OrsGeocodificador({
    apiKey: 'clave-de-prueba',      // Nunca la clave real en una prueba
    baseUrl: 'https://geo.falso',   // Dirección falsa: si se llamara a internet, fallaría
  });

  // Pone un fetch falso que responde con ese cuerpo y ese código HTTP
  function responder(cuerpo: unknown, status = 200) {
    const fetchFalso = vi.fn().mockResolvedValue(new Response(JSON.stringify(cuerpo), { status }));
    vi.stubGlobal('fetch', fetchFalso);
    return fetchFalso;
  }

  afterEach(() => {
    vi.unstubAllGlobals();          // Devuelve el fetch real después de cada prueba
  });

    // ###### BLOQUE 4 ###### Encontrado: traduce a DatosLugar y pide bien la búsqueda
  it('traduce un resultado exacto a nombre y coordenadas', async () => {
    const fetchFalso = responder(respuestaEncontrado);

    const lugar = await geocodificador.buscar('Calle de Alcalá 1, Madrid');

    expect(lugar).toEqual({
      nombre: 'Calle de Alcalá 1, Madrid, España',
      latitud: 40.417214,             // Ojo: el buscador da [longitud, latitud]
      longitud: -3.702205,
    });

    const [url, opciones] = fetchFalso.mock.calls[0];
    const peticion = new URL(url);
    expect(peticion.origin + peticion.pathname).toBe('https://geo.falso/search');
    expect(peticion.searchParams.get('text')).toBe('Calle de Alcalá 1, Madrid');
    expect(peticion.searchParams.get('size')).toBe('1');
    expect(peticion.searchParams.get('boundary.country')).toBe('ES');
    expect(peticion.searchParams.get('lang')).toBe('es');
    expect(opciones.headers.Authorization).toBe('clave-de-prueba');
  });

    // ###### BLOQUE 5 ###### No encontrado: null
  it('si no hay resultados, devuelve null', async () => {
    responder(respuestaVacia);

    expect(await geocodificador.buscar('Qwzxkvbnmpl')).toBeNull();
  });

  it('si solo encuentra algo aproximado (fallback), devuelve null', async () => {
    responder(respuestaAproximada);

    expect(await geocodificador.buscar('Parque del Retiro, Madrid')).toBeNull();
  });

    // ###### BLOQUE 6 ###### Sin servicio: GeocodingUnavailableException
  it('si el buscador responde con un error, lanza GeocodingUnavailableException', async () => {
    responder({ error: 'Service Unavailable' }, 503);

    await expect(geocodificador.buscar('Calle de Alcalá 1, Madrid')).rejects.toThrow(
      GeocodingUnavailableException,
    );
  });

  it('si no hay conexión, lanza GeocodingUnavailableException', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(geocodificador.buscar('Calle de Alcalá 1, Madrid')).rejects.toThrow(
      GeocodingUnavailableException,
    );
  });
});

