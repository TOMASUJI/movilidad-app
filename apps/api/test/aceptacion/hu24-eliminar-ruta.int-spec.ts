// Prueba de aceptación de la HU24 · Eliminar ruta

// ###### BLOQUE 1 ###### Imports
import { randomUUID } from 'node:crypto';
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
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { RouteNotFoundException } from '../../src/rutas/domain/excepciones.js';

import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';

describe('HU24 · Eliminar ruta', () => {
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
        throw new Error('Eliminar una ruta no debe calcular rutas');
      },
      async calcularAlternativas() {
        throw new Error('Eliminar una ruta no debe calcular alternativas');
      },
    };

    const geocodificador: Geocodificador = {
      async buscar() {
        throw new Error('Eliminar una ruta no debe geocodificar');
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
  it('EV24.1 / EV24.2 · elimina la única ruta guardada y deja la lista vacía', async () => {
    // GIVEN: usuario con sesión y una única ruta guardada entre Casa y Trabajo
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const ruta = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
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

    // WHEN: solicita eliminar la ruta
    await servicio.eliminarRuta(token, ruta.id);

    // THEN: la ruta desaparece y el usuario no tiene rutas guardadas
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: ruta.id },
      }),
    ).toBeNull();

    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: usuario.id },
      }),
    ).toBe(0);
  });

  it('EV24.3 · permite eliminar una ruta favorita', async () => {
    // GIVEN: usuario con sesión y una ruta favorita guardada
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const ruta = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      favorito: true,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [-3.7037, 40.4469],
          [-3.6919, 40.4466],
        ],
      },
    });

    // WHEN: solicita eliminar la ruta favorita
    await servicio.eliminarRuta(token, ruta.id);

    // THEN: la ruta se elimina aunque estuviera marcada como favorita
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: ruta.id },
      }),
    ).toBeNull();

    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: usuario.id },
      }),
    ).toBe(0);
  });

  it('EV24.4 · elimina una ruta y conserva las demás intactas', async () => {
    // GIVEN: usuario con sesión y varias rutas guardadas
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const datos = {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE' as const,
      tipo: 'RAPIDA' as const,
      trayecto: {
        type: 'LineString' as const,
        coordinates: [
          [-3.7037, 40.4469],
          [-3.6919, 40.4466],
        ] as [number, number][],
      },
    };

    const eliminar = await crearRutaGuardada(bd.prisma, usuario.id, datos);

    const conservar = await crearRutaGuardada(bd.prisma, usuario.id, {
      ...datos,
      tipo: 'CORTA',
      favorito: true,
    });

    const otra = await crearRutaGuardada(bd.prisma, usuario.id, {
      ...datos,
      modo: 'BICICLETA',
    });

    // WHEN: elimina únicamente la ruta seleccionada
    await servicio.eliminarRuta(token, eliminar.id);

    // THEN: desaparece esa ruta y las otras conservan todos sus datos
    expect(
      await bd.prisma.ruta.findUnique({ where: { id: eliminar.id } }),
    ).toBeNull();

    const restantes = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(restantes).toHaveLength(2);
    expect(restantes).toEqual(expect.arrayContaining([conservar, otra]));
  });

  it('EI24.1 · si la ruta no existe, RouteNotFoundException y no elimina ninguna', async () => {
    // GIVEN: usuario con sesión y una ruta guardada
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const existente = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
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

    const idInexistente = randomUUID();

    // WHEN + THEN: intenta eliminar una ruta inexistente
    await expect(servicio.eliminarRuta(token, idInexistente)).rejects.toThrow(
      RouteNotFoundException,
    );

    // THEN: la ruta existente permanece intacta
    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(guardadas).toEqual([existente]);
  });
  it('EI24.2 · rechaza eliminar una ruta de otro usuario', async () => {
    // GIVEN: Ana tiene sesión y Manolo tiene una ruta guardada
    const ana = await prepararUsuario('ana@gmail.com');
    const manolo = await prepararUsuario('manolo@gmail.com');

    const rutaManolo = await crearRutaGuardada(bd.prisma, manolo.usuario.id, {
      idOrigen: manolo.casa.id,
      idDestino: manolo.trabajo.id,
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

    // WHEN + THEN: Ana intenta eliminar la ruta de Manolo
    await expect(
      servicio.eliminarRuta(ana.token, rutaManolo.id),
    ).rejects.toThrow(RouteNotFoundException);

    // THEN: la ruta de Manolo sigue existiendo sin modificaciones
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: rutaManolo.id },
      }),
    ).toEqual(rutaManolo);
  });

  it('EI24.3 · rechaza eliminar dos veces la misma ruta', async () => {
    // GIVEN: usuario con sesión y una ruta que ya ha eliminado
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const ruta = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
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

    await servicio.eliminarRuta(token, ruta.id);

    // WHEN + THEN: intenta eliminarla de nuevo
    await expect(servicio.eliminarRuta(token, ruta.id)).rejects.toThrow(
      RouteNotFoundException,
    );

    // THEN: la ruta sigue eliminada
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: ruta.id },
      }),
    ).toBeNull();

    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: usuario.id },
      }),
    ).toBe(0);
  });

  it('EI24.4 · rechaza eliminar una ruta sin sesión válida', async () => {
    // GIVEN: un usuario tiene una ruta guardada
    const { usuario, casa, trabajo } = await prepararUsuario();

    const ruta = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      trayecto: {
        type: 'LineString',
        coordinates: [
          [casa.longitud, casa.latitud],
          [trabajo.longitud, trabajo.latitud],
        ],
      },
    });

    // WHEN + THEN: intenta eliminarla con un token sin sesión
    await expect(
      servicio.eliminarRuta('token-sin-sesion', ruta.id),
    ).rejects.toThrow(NotLoggedInUserException);

    // THEN: la ruta permanece intacta en la base de datos
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: ruta.id },
      }),
    ).toEqual(ruta);
  });
});
