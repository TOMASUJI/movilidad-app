// Prueba de aceptación de la HU23 · Listar rutas guardadas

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
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';

import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { NoSavedRoutesException } from '../../src/rutas/domain/excepciones.js';
import type { LineaRuta } from '../../src/rutas/domain/ruta.js';

import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';

describe('HU23 · Listar rutas guardadas', () => {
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
        throw new Error('Listar rutas guardadas no debe calcular rutas');
      },
      async calcularAlternativas() {
        throw new Error('HU23 recibe la ruta ya calculada');
      },
    };

    const geocodificador: Geocodificador = {
      async buscar() {
        throw new Error('Listar rutas guardadas no debe geocodificar');
      },
    };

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

  // ###### BLOQUE 3 ###### Preparación de los datos
  async function prepararUsuario(correo = 'ana@gmail.com') {
    const usuario = await crearUsuario(bd.prisma, { correo });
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

    return { usuario, token, casa, trabajo };
  }

  // ###### BLOQUE 4 ###### Escenarios
  // Aquí añadiremos las pruebas.

  it('EV23.1 / EV23.4 · muestra la ruta guardada del usuario', async () => {
    // GIVEN: usuario con sesión y una ruta guardada entre Casa y Trabajo
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const guardada = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      distanciaKm: 2.3,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [-3.7037, 40.4469],
          [-3.6919, 40.4466],
        ],
      },
    });

    // WHEN: el usuario consulta sus rutas guardadas
    const rutas = await servicio.listarRutasUsuario(token);

    // THEN: recibe su ruta con la información guardada
    expect(rutas).toHaveLength(1);
    expect(rutas[0]).toMatchObject({
      id: guardada.id,
      idUsuario: usuario.id,
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      distanciaKm: 2.3,
      duracionMinutos: 9,
      trayecto: guardada.trayecto,
      favorito: false,
    });
  });

  it('EV23.2 · muestra las rutas favoritas antes que las demás', async () => {
    // GIVEN: usuario con sesión, una ruta normal y una favorita
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const normal = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      favorito: false,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [-3.7037, 40.4469],
          [-3.6919, 40.4466],
        ],
      },
    });

    const favorita = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE',
      tipo: 'CORTA',
      favorito: true,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [-3.7037, 40.4469],
          [-3.6919, 40.4466],
        ],
      },
    });

    // WHEN: el usuario consulta sus rutas guardadas
    const rutas = await servicio.listarRutasUsuario(token);

    // THEN: aparecen ambas, con la favorita primero
    expect(rutas.map((ruta) => ruta.id)).toEqual([favorita.id, normal.id]);
    expect(rutas.map((ruta) => ruta.favorito)).toEqual([true, false]);
  });

  it('EV23.3 · cada usuario ve solo sus propias rutas', async () => {
    // GIVEN: dos usuarios con sesión y una ruta guardada cada uno
    const ana = await prepararUsuario('ana@gmail.com');
    const manolo = await prepararUsuario('manolo@gmail.com');

    const rutaAna = await crearRutaGuardada(bd.prisma, ana.usuario.id, {
      idOrigen: ana.casa.id,
      idDestino: ana.trabajo.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      trayecto: {
        type: 'LineString',
        coordinates: [
          [-3.7037, 40.4469],
          [-3.6919, 40.4466],
        ],
      },
    });

    const rutaManolo = await crearRutaGuardada(bd.prisma, manolo.usuario.id, {
      idOrigen: manolo.casa.id,
      idDestino: manolo.trabajo.id,
      modo: 'BICICLETA',
      tipo: 'CORTA',
      trayecto: {
        type: 'LineString',
        coordinates: [
          [-3.7037, 40.4469],
          [-3.6919, 40.4466],
        ],
      },
    });

    // WHEN: cada usuario consulta sus rutas
    const rutasAna = await servicio.listarRutasUsuario(ana.token);
    const rutasManolo = await servicio.listarRutasUsuario(manolo.token);

    // THEN: cada lista contiene exclusivamente la ruta de su usuario
    expect(rutasAna).toHaveLength(1);
    expect(rutasAna[0]).toMatchObject({
      id: rutaAna.id,
      idUsuario: ana.usuario.id,
    });

    expect(rutasManolo).toHaveLength(1);
    expect(rutasManolo[0]).toMatchObject({
      id: rutaManolo.id,
      idUsuario: manolo.usuario.id,
    });
  });

  it('EI23.1 · sin rutas guardadas, NoSavedRoutesException', async () => {
    // GIVEN: usuario con sesión iniciada y ninguna ruta guardada
    const { usuario, token } = await prepararUsuario();

    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: usuario.id },
      }),
    ).toBe(0);

    // WHEN + THEN: consulta sus rutas y recibe la excepción
    await expect(servicio.listarRutasUsuario(token)).rejects.toThrow(
      NoSavedRoutesException,
    );
  });

  it('EI23.2 · sin sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: una cuenta existente, sin ninguna sesión iniciada
    await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });

    // WHEN + THEN: intenta consultar rutas con un token inexistente
    await expect(
      servicio.listarRutasUsuario('token-sin-sesion'),
    ).rejects.toThrow(NotLoggedInUserException);
  });
});
