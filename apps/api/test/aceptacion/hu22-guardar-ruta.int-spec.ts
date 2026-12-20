// Prueba de aceptación de la HU22 · Guardar ruta

// ###### BLOQUE 1 ###### Imports
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  prepararBaseDatosPruebas,
  type BaseDatosPruebas,
} from '../support/base-datos-pruebas.js';
import {
  crearLugar,
  crearRutaGuardada,
  crearSesion,
  crearUsuario,
  vaciarBaseDatos,
} from '../support/datos-pruebas.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';

import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import type { DatosRuta, RutaCalculada } from '../../src/rutas/domain/ruta.js';
import {
  RouteNotAvailableException,
  RouteAlreadySavedException,
} from '../../src/rutas/domain/excepciones.js';

import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';

describe('HU22 · Guardar ruta', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: RutasService;

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);

    const sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      new MemoriaRegistroProcesos(),
    );

    const calculador: CalculadorRutas = {
      async calcular() {
        throw new Error('HU22 recibe la ruta ya calculada');
      },
      async calcularAlternativas() {
        throw new Error('HU22 recibe la ruta ya calculada');
      },
    };

    const geocodificador: Geocodificador = { buscar: async () => null };

    servicio = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculador,
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      geocodificador,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Preparación de los datos de cada escenario
  async function prepararRuta(conSesion = true) {
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });

    const casa = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'Cuatro Caminos',
      alias: 'Casa',
      latitud: 40.4469,
      longitud: -3.7037,
    });
    const trabajo = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'Nuevos Ministerios',
      alias: 'Trabajo',
      latitud: 40.4466,
      longitud: -3.6919,
    });

    const calculada: RutaCalculada = {
      distanciaKm: 2.3,
      duracionMinutos: 9,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [-3.7037, 40.4469],
          [-3.6919, 40.4466],
        ],
      },
    };

    const datos: DatosRuta = {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      ...calculada,
    };

    const token = conSesion
      ? await crearSesion(bd.prisma, usuario.id)
      : 'token_invalido';

    return { usuario, casa, trabajo, token, datos };
  }

  // ###### BLOQUE 4 ###### Escenarios
  it('EV22.1 · guarda una ruta calculada entre Casa y Trabajo', async () => {
    // GIVEN: usuario con sesión iniciada y una ruta calculada entre sus lugares
    const { usuario, token, datos } = await prepararRuta();

    // WHEN: el usuario guarda la ruta calculada
    const ruta = await servicio.guardarRuta(token, datos);

    // THEN: se guarda una ruta del usuario con los datos calculados
    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(guardadas).toHaveLength(1);
    expect(guardadas[0]).toMatchObject({
      id: ruta.id,
      idUsuario: usuario.id,
      ...datos,
      favorito: false,
    });
  });

  it('EI22.1 · sin una ruta calculada, RouteNotAvailableException', async () => {
    // GIVEN: usuario con sesión iniciada, pero sin una ruta calculada disponible
    const { token } = await prepararRuta();

    // WHEN + THEN: intenta guardar una ruta no disponible
    await expect(
      servicio.guardarRuta(token, undefined as unknown as DatosRuta),
    ).rejects.toThrow(RouteNotAvailableException);

    // THEN: no se ha guardado ninguna ruta
    expect(await bd.prisma.ruta.count()).toBe(0);
  });

  it('EI22.2 · sin sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: usuario con lugares registrados, pero sin sesión iniciada
    const { token, datos } = await prepararRuta(false);

    // WHEN + THEN: intenta guardar la ruta sin una sesión válida
    await expect(servicio.guardarRuta(token, datos)).rejects.toThrow(
      NotLoggedInUserException,
    );

    // THEN: no se ha guardado ninguna ruta
    expect(await bd.prisma.ruta.count()).toBe(0);
  });

  it('EI22.3 · rechaza una ruta que ya está guardada', async () => {
    // GIVEN: usuario con sesión y una ruta ya guardada
    const { usuario, token, datos } = await prepararRuta();
    const existente = await crearRutaGuardada(bd.prisma, usuario.id, datos);

    // WHEN + THEN: intenta guardar la misma ruta y se rechaza
    await expect(servicio.guardarRuta(token, datos)).rejects.toThrow(
      RouteAlreadySavedException,
    );

    // THEN: solo permanece la ruta original, sin modificaciones
    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(guardadas).toEqual([existente]);
  });

  it('EV22.2 · permite guardar los mismos lugares con tipos distintos', async () => {
    // GIVEN: usuario con sesión y una ruta rápida ya guardada
    const { usuario, token, datos } = await prepararRuta();
    const existente = await crearRutaGuardada(bd.prisma, usuario.id, datos);

    const corta: DatosRuta = {
      ...datos,
      tipo: 'CORTA',
      distanciaKm: 2.0,
      duracionMinutos: 11,
    };

    // WHEN: guarda una ruta corta entre los mismos lugares
    const creada = await servicio.guardarRuta(token, corta);

    // THEN: se conservan ambas rutas con sus respectivos datos
    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(guardadas).toHaveLength(2);
    expect(creada.id).not.toBe(existente.id);
    expect(guardadas.find((ruta) => ruta.id === existente.id)).toEqual(
      existente,
    );
    expect(guardadas.find((ruta) => ruta.id === creada.id)).toMatchObject({
      idUsuario: usuario.id,
      ...corta,
    });
  });

  it('EV22.4 · guarda una ruta con nombre propio', async () => {
    // GIVEN: usuario con sesión y una ruta calculada con nombre propio
    const { usuario, token, datos } = await prepararRuta();
    const datosConNombre = {
      ...datos,
      nombre: 'Mi ruta al trabajo',
    };

    // WHEN: guarda la ruta con ese nombre
    const creada = await servicio.guardarRuta(token, datosConNombre);

    // THEN: el nombre queda guardado junto con los datos de la ruta
    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(guardadas).toHaveLength(1);
    expect(guardadas[0]).toMatchObject({
      id: creada.id,
      idUsuario: usuario.id,
      ...datosConNombre,
    });
    expect(creada).toMatchObject({
      nombre: 'Mi ruta al trabajo',
    });
  });

  it('EI22.4 · si falla el almacenamiento, no guarda la ruta', async () => {
    // GIVEN: usuario con sesión y una ruta válida, pero el almacenamiento falla
    const { token, datos } = await prepararRuta();
    const errorAlmacenamiento = new Error('Almacenamiento no disponible');

    const guardar = vi
      .spyOn(PrismaRutaRepository.prototype, 'guardar')
      .mockRejectedValueOnce(errorAlmacenamiento);

    try {
      // WHEN + THEN: intenta guardar y recibe el error de almacenamiento
      await expect(servicio.guardarRuta(token, datos)).rejects.toBe(
        errorAlmacenamiento,
      );

      // THEN: se intentó guardar, pero no se ha creado ninguna ruta
      expect(guardar).toHaveBeenCalledTimes(1);
      expect(await bd.prisma.ruta.count()).toBe(0);
    } finally {
      guardar.mockRestore();
    }
  });
});
