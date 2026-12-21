// Prueba de integración de la HU19 · Ruta más corta entre dos puntos
// Mismos escenarios que la de aceptación, pero con openrouteservice sustituido por un calculador falso

// ###### BLOQUE 1 ###### Imports
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import type { RutaCalculada } from '../../src/rutas/domain/ruta.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { InvalidDestinationException } from '../../src/rutas/domain/excepciones.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

describe('HU19 · Ruta más corta entre dos puntos (integración)', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: RutasService;

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

  // Tres rutas posibles entre Casa y Trabajo. La más corta es la última y la más lenta.
  const lineaCasaTrabajo: RutaCalculada['trayecto'] = {
    type: 'LineString',
    coordinates: [
      [-3.7037, 40.4469],
      [-3.6919, 40.4466],
    ],
  };
  const rapida: RutaCalculada = { distanciaKm: 3.4, duracionMinutos: 7, trayecto: lineaCasaTrabajo };
  const media: RutaCalculada = { distanciaKm: 2.6, duracionMinutos: 9, trayecto: lineaCasaTrabajo };
  const corta: RutaCalculada = { distanciaKm: 1.9, duracionMinutos: 14, trayecto: lineaCasaTrabajo };

  // Sustituye a openrouteservice: apunta con qué lo llaman y devuelve las tres rutas
  const calculadorFalso = {
    calcular: vi.fn<CalculadorRutas['calcular']>(),                          // La HU19 no la usa
    calcularAlternativas: vi.fn<CalculadorRutas['calcularAlternativas']>(),
  };

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    calculadorFalso.calcular.mockReset();
    calculadorFalso.calcularAlternativas.mockReset();
    calculadorFalso.calcularAlternativas.mockResolvedValue([rapida, media, corta]);

    const sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      new MemoriaRegistroProcesos(),
    );
    servicio = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculadorFalso,
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      geocodificadorQueNoSeUsa,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo (los de la issue)
  const casa = { nombre: 'Cuatro Caminos', alias: 'Casa', latitud: 40.4469, longitud: -3.7037 };
  const trabajo = { nombre: 'Nuevos Ministerios', alias: 'Trabajo', latitud: 40.4466, longitud: -3.6919 };

  async function anaConSusLugares() {
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    const lugarCasa = await crearLugar(bd.prisma, ana.id, casa);
    const lugarTrabajo = await crearLugar(bd.prisma, ana.id, trabajo);
    return { token, lugarCasa, lugarTrabajo };
  }

  // ###### BLOQUE 4 ###### Escenarios
  it('EV19.1 · de las rutas posibles entre Casa y Trabajo, devuelve la de menor distancia', async () => {
    // GIVEN: Ana con sesión y sus lugares; el calculador da tres rutas posibles
    const { token, lugarCasa, lugarTrabajo } = await anaConSusLugares();

    // WHEN: pide la ruta más corta de Casa a Trabajo
    const ruta = await servicio.calcularRutaCorta(token, {
      origen: { tipo: 'lugar', idLugar: lugarCasa.id },
      destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
      modo: 'COCHE',
    });

    // THEN: devuelve la de 1,9 km, aunque sea la última de la lista y la más lenta
    expect(ruta).toEqual(corta);
    expect(calculadorFalso.calcularAlternativas).toHaveBeenCalledWith(
      { latitud: casa.latitud, longitud: casa.longitud },
      { latitud: trabajo.latitud, longitud: trabajo.longitud },
      'COCHE',
    );
  });

  it('EI19.1 · con un destino que no es un lugar de Ana ("Taza"), InvalidDestinationException', async () => {
    // GIVEN: Ana con sesión y sus lugares, pero "Taza" no es ninguno de ellos
    const { token, lugarCasa } = await anaConSusLugares();
    const taza = randomUUID();

    // WHEN + THEN: se rechaza sin llegar a llamar al calculador
    await expect(
      servicio.calcularRutaCorta(token, {
        origen: { tipo: 'lugar', idLugar: lugarCasa.id },
        destino: { tipo: 'lugar', idLugar: taza },
        modo: 'COCHE',
      }),
    ).rejects.toThrow(InvalidDestinationException);
    expect(calculadorFalso.calcularAlternativas).not.toHaveBeenCalled();
  });

  it('EI19.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: los lugares de Ana existen, pero el token no es de ninguna sesión
    const { lugarCasa, lugarTrabajo } = await anaConSusLugares();

    // WHEN + THEN: se rechaza sin llegar a llamar al calculador
    await expect(
      servicio.calcularRutaCorta('token-que-no-existe', {
        origen: { tipo: 'lugar', idLugar: lugarCasa.id },
        destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
        modo: 'COCHE',
      }),
    ).rejects.toThrow(NotLoggedInUserException);
    expect(calculadorFalso.calcularAlternativas).not.toHaveBeenCalled();
  });
});
