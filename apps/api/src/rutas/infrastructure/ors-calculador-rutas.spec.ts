// Prueba unitaria del adaptador OrsCalculadorRutas, con Openrouteservice simulado

// ###### BLOQUE 1 ###### Imports
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrsCalculadorRutas } from './ors-calculador-rutas.js';
import { APIConnectionException, RouteNotCalculableException } from '../domain/excepciones.js';

// ###### BLOQUE 2 ###### Lo que devolvería Openrouteservice (copia reducida de la respuesta real)
const respuestaOrs = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-0.0513, 39.9864],
          [-0.2, 39.7],
          [-0.3763, 39.4699],
        ],
      },
      properties: {
        summary: { distance: 74512.3, duration: 3478.9 },   // metros y segundos
      },
    },
  ],
};

// ###### BLOQUE 3 ###### Preparación
describe('OrsCalculadorRutas', () => {        // describe('OrsCalculadorRutas', () => { ... }) agrupa todas las pruebas del adaptador.
  const calculador = new OrsCalculadorRutas({ // El objeto que probamos
    apiKey: 'clave-de-prueba',                // Nunca la clave real en una prueba
    baseUrl: 'https://ors.falso',             // Una dirección falsa: si se llamara a internet, fallaría
  });

  const castellon = { latitud: 39.9864, longitud: -0.0513 };      //Salida
  const valencia = { latitud: 39.4699, longitud: -0.3763 };       //Destino

  afterEach(() => {
    vi.unstubAllGlobals();                 // Devuelve el fetch real después de cada prueba
  });

  // ###### BLOQUE 4 ###### Traduce la respuesta de Openrouteservice a nuestra RutaCalculada
  it('traduce la respuesta de Openrouteservice a una RutaCalculada', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(respuestaOrs), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchFalso);

    const ruta = await calculador.calcular(castellon, valencia, 'COCHE');

    expect(ruta).toEqual({
      distanciaKm: 74.51,                       // 74512,3 m → km con 2 decimales
      duracionMinutos: 58,                      // 3478,9 s → minutos redondeados
      trayecto: respuestaOrs.features[0].geometry,
    });

    const [url, opciones] = fetchFalso.mock.calls[0];
    expect(url).toBe('https://ors.falso/v2/directions/driving-car/geojson');
    expect(opciones.method).toBe('POST');
    expect(opciones.headers.Authorization).toBe('clave-de-prueba');
    expect(JSON.parse(opciones.body).coordinates).toEqual([
      [-0.0513, 39.9864],                       // [longitud, latitud]: ORS va al revés que nosotros
      [-0.3763, 39.4699],
    ]);
  });

  // ###### BLOQUE 5 ###### Cada modo de transporte usa su perfil de Openrouteservice
  it.each([     // it.each es una prueba parametrizada, se ejecuta una vez por cada línea
    ['COCHE', 'driving-car'],
    ['BICICLETA', 'cycling-regular'],
    ['A_PIE', 'foot-walking'],
  ] as const)('el modo %s usa el perfil %s', async (modo, perfil) => {
    const fetchFalso = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(respuestaOrs), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchFalso);

    await calculador.calcular(castellon, valencia, modo);

    const [url] = fetchFalso.mock.calls[0];
    expect(url).toBe(`https://ors.falso/v2/directions/${perfil}/geojson`);
  });

  // ###### BLOQUE 6 ###### Si Openrouteservice no puede calcular la ruta, RouteNotCalculableException
  it('si Openrouteservice responde con un error, lanza RouteNotCalculableException', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 2010, message: 'Could not find routable point' } }), {
          status: 404,
        }),
      ),
    );

    await expect(calculador.calcular(castellon, valencia, 'COCHE')).rejects.toThrow(
      RouteNotCalculableException,
    );
  });

  // ###### BLOQUE 7 ###### calcularAlternativas pide varias rutas y las traduce todas (HU18)
  it('calcularAlternativas pide rutas alternativas y las traduce todas', async () => {
    const respuestaConAlternativas = {
      type: 'FeatureCollection',
      features: [
        respuestaOrs.features[0],                         // La misma de antes: 74512,3 m y 3478,9 s
        {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[-0.0513, 39.9864], [-0.3763, 39.4699]] },
          properties: { summary: { distance: 71200, duration: 3900 } },   // Más corta pero más lenta
        },
      ],
    };
    const fetchFalso = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(respuestaConAlternativas), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchFalso);

    const rutas = await calculador.calcularAlternativas(castellon, valencia, 'COCHE');

    expect(rutas).toEqual([
      { distanciaKm: 74.51, duracionMinutos: 58, trayecto: respuestaConAlternativas.features[0].geometry },
      { distanciaKm: 71.2, duracionMinutos: 65, trayecto: respuestaConAlternativas.features[1].geometry },
    ]);

    const [, opciones] = fetchFalso.mock.calls[0];
    expect(JSON.parse(opciones.body).alternative_routes).toEqual({ target_count: 3 });
  });


    // ###### BLOQUE 8 ###### Sin conexión con Openrouteservice, APIConnectionException (HU18)
  it('si no hay conexión con Openrouteservice, lanza APIConnectionException', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(calculador.calcularAlternativas(castellon, valencia, 'COCHE')).rejects.toThrow(
      APIConnectionException,
    );
  });

});
