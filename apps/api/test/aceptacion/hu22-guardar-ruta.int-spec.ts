// Prueba de aceptación de la HU22 · Guardar ruta

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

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

import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import type {
  DatosRuta,
  RutaCalculada,
} from '../../src/rutas/domain/ruta.js';
import { RouteNotAvailableException, RouteAlreadySavedException } from '../../src/rutas/domain/excepciones.js';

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
    };

    servicio = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculador,
      new FabricaEstrategiaCoste(),
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Escenarios
  // Aquí añadiremos las pruebas.

  it('EV22.1 · guarda una ruta calculada entre Casa y Trabajo', async () => {
    // GIVEN: usuario con sesión iniciada y los lugares de origen y destino
    const usuario = await crearUsuario(bd.prisma, {
        correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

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
    const usuario = await crearUsuario(bd.prisma, {
        correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    // WHEN + THEN: intenta guardar una ruta no disponible
    await expect(
        servicio.guardarRuta(token, undefined as unknown as DatosRuta),
    ).rejects.toThrow(RouteNotAvailableException);

    // THEN: no se ha guardado ninguna ruta
    expect(await bd.prisma.ruta.count()).toBe(0);
  });

  it('EI22.2 · sin sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: usuario con lugares registrados, pero sin sesión iniciada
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

    const datos: DatosRuta = {
        idOrigen: casa.id,
        idDestino: trabajo.id,
        modo: 'COCHE',
        tipo: 'RAPIDA',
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

    // WHEN + THEN: intenta guardar la ruta sin una sesión válida
    await expect(
        servicio.guardarRuta('token_invalido', datos),
    ).rejects.toThrow(NotLoggedInUserException);

    // THEN: no se ha guardado ninguna ruta
    expect(await bd.prisma.ruta.count()).toBe(0);
  });

  it('EI22.3 · rechaza una ruta que ya está guardada', async () => {
    // GIVEN: usuario con sesión y una ruta ya guardada
    const usuario = await crearUsuario(bd.prisma, {
        correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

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

    const datos: DatosRuta = {
        idOrigen: casa.id,
        idDestino: trabajo.id,
        modo: 'COCHE',
        tipo: 'RAPIDA',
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

    const existente = await crearRutaGuardada(
        bd.prisma,
        usuario.id,
        datos,
    );

    // WHEN + THEN: intenta guardar la misma ruta y se rechaza
    await expect(
        servicio.guardarRuta(token, datos),
    ).rejects.toThrow(RouteAlreadySavedException);

    // THEN: solo permanece la ruta original, sin modificaciones
    const guardadas = await bd.prisma.ruta.findMany({
        where: { idUsuario: usuario.id },
    });

    expect(guardadas).toEqual([existente]);
    });
});