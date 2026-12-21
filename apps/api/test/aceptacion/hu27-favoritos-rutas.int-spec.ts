// Prueba de aceptación de la HU27 · Favoritos de rutas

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
import {
  preciosCombustibleNoUsados,
  preciosElectricidadNoUsados,
} from '../support/precios-no-usados.js';

import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';

import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';

import type { Lugar } from '../../src/lugares/domain/lugar.js';
import type { TipoRuta } from '../../src/rutas/domain/ruta.js';

import {
  RouteAlreadyFavoriteException,
  RouteFavoriteLimitExceededException,
  RouteNotSavedException,
} from '../../src/rutas/domain/excepciones.js';

describe('HU27 · Favoritos de rutas', () => {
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
        throw new Error('HU27 no debe calcular rutas');
      },
      async calcularAlternativas() {
        throw new Error('HU27 no debe calcular alternativas');
      },
    };

    const geocodificador: Geocodificador = {
      async buscar() {
        throw new Error('HU27 no debe geocodificar');
      },
    };

    servicio = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculador,
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),      new PrismaVehiculoRepository(bd.prisma),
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

    const aeropuerto = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'Aeropuerto',
      latitud: 40.4983,
      longitud: -3.5676,
    });

    return { usuario, token, casa, trabajo, aeropuerto };
  }

  async function prepararRuta(
    idUsuario: string,
    origen: Lugar,
    destino: Lugar,
    tipo: TipoRuta = 'RAPIDA',
    favorito = false,
  ) {
    return crearRutaGuardada(bd.prisma, idUsuario, {
      idOrigen: origen.id,
      idDestino: destino.id,
      modo: 'COCHE',
      tipo,
      favorito,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [origen.longitud, origen.latitud],
          [destino.longitud, destino.latitud],
        ],
      },
    });
  }

  // ###### BLOQUE 4 ###### Escenarios
  // Aquí añadiremos las pruebas.

  it('EV27.1 · marca Casa-Aeropuerto como favorita y aparece primero', async () => {
    // GIVEN: usuario con sesión y dos rutas guardadas, ninguna favorita
    const { usuario, token, casa, trabajo, aeropuerto } =
      await prepararUsuario();

    const rutaTrabajo = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      favorito: false,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [casa.longitud, casa.latitud],
          [trabajo.longitud, trabajo.latitud],
        ],
      },
    });

    const rutaAeropuerto = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: aeropuerto.id,
      modo: 'COCHE',
      tipo: 'RAPIDA',
      favorito: false,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [casa.longitud, casa.latitud],
          [aeropuerto.longitud, aeropuerto.latitud],
        ],
      },
    });

    // WHEN: marca la ruta al aeropuerto como favorita
    await servicio.marcarFavorito(token, rutaAeropuerto.id);

    // THEN: solo esa ruta queda marcada como favorita
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: rutaAeropuerto.id },
      }),
    ).toMatchObject({ favorito: true });

    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: rutaTrabajo.id },
      }),
    ).toEqual(rutaTrabajo);

    // THEN: la favorita aparece primero en la lista
    const rutas = await servicio.listarRutasUsuario(token);

    expect(rutas.map((ruta) => ruta.id)).toEqual([
      rutaAeropuerto.id,
      rutaTrabajo.id,
    ]);
  });

  it('EV27.2 · marca la tercera de cuatro rutas y la muestra primero', async () => {
    // GIVEN: cuatro rutas guardadas en este orden, ninguna favorita
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const primera = await prepararRuta(usuario.id, casa, trabajo, 'RAPIDA');
    const segunda = await prepararRuta(usuario.id, casa, trabajo, 'CORTA');
    const tercera = await prepararRuta(usuario.id, casa, trabajo, 'ECONOMICA');
    const cuarta = await prepararRuta(usuario.id, casa, trabajo, 'ECOLOGICA');

    // WHEN: marca la tercera como favorita
    await servicio.marcarFavorito(token, tercera.id);

    // THEN: pasa al primer puesto y las demás conservan su orden original
    const rutas = await servicio.listarRutasUsuario(token);

    expect(rutas.map((ruta) => ruta.id)).toEqual([
      tercera.id,
      primera.id,
      segunda.id,
      cuarta.id,
    ]);

    // THEN: únicamente cambia el estado de favorito de la tercera
    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(guardadas).toHaveLength(4);
    expect(guardadas).toEqual(
      expect.arrayContaining([
        primera,
        segunda,
        { ...tercera, favorito: true },
        cuarta,
      ]),
    );
  });

  it('EV27.3 · conserva el orden original entre favoritas y entre no favoritas', async () => {
    // GIVEN: cuatro rutas guardadas en este orden, ninguna favorita
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const primera = await prepararRuta(usuario.id, casa, trabajo, 'RAPIDA');
    const segunda = await prepararRuta(usuario.id, casa, trabajo, 'CORTA');
    const tercera = await prepararRuta(usuario.id, casa, trabajo, 'ECONOMICA');
    const cuarta = await prepararRuta(usuario.id, casa, trabajo, 'ECOLOGICA');

    // WHEN: marca primero la cuarta y después la segunda
    await servicio.marcarFavorito(token, cuarta.id);
    await servicio.marcarFavorito(token, segunda.id);

    // THEN: las favoritas aparecen primero, según su orden original
    const rutas = await servicio.listarRutasUsuario(token);

    expect(rutas.map((ruta) => ruta.id)).toEqual([
      segunda.id,
      cuarta.id,
      primera.id,
      tercera.id,
    ]);

    expect(rutas.map((ruta) => ruta.favorito)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it('EV27.4 · marca la única ruta como favorita y conserva su posición', async () => {
    // GIVEN: usuario con sesión y una única ruta guardada no favorita
    const { usuario, token, casa, trabajo } = await prepararUsuario();
    const ruta = await prepararRuta(usuario.id, casa, trabajo);

    // WHEN: marca la ruta como favorita
    const marcada = await servicio.marcarFavorito(token, ruta.id);

    // THEN: devuelve la misma ruta con el estado actualizado
    expect(marcada).toMatchObject({
      id: ruta.id,
      idUsuario: usuario.id,
      favorito: true,
    });

    // THEN: en la base de datos solo cambia el estado de favorito
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: ruta.id },
      }),
    ).toEqual({
      ...ruta,
      favorito: true,
    });

    // THEN: la lista sigue conteniendo únicamente esa ruta
    const rutas = await servicio.listarRutasUsuario(token);

    expect(rutas).toHaveLength(1);
    expect(rutas[0]).toMatchObject({
      id: ruta.id,
      favorito: true,
    });
  });

  it('EV27.5 · desmarca una favorita y recupera su orden original', async () => {
    // GIVEN: tres rutas; la segunda es favorita
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const primera = await prepararRuta(usuario.id, casa, trabajo, 'RAPIDA');
    const segunda = await prepararRuta(
      usuario.id,
      casa,
      trabajo,
      'CORTA',
      true,
    );
    const tercera = await prepararRuta(usuario.id, casa, trabajo, 'ECONOMICA');

    // GIVEN: la favorita aparece antes de las demás
    const antes = await servicio.listarRutasUsuario(token);
    expect(antes.map((ruta) => ruta.id)).toEqual([
      segunda.id,
      primera.id,
      tercera.id,
    ]);

    // WHEN: desmarca la segunda ruta
    const desmarcada = await servicio.desmarcarFavorito(token, segunda.id);

    // THEN: devuelve la misma ruta sin marcar
    expect(desmarcada).toMatchObject({
      id: segunda.id,
      favorito: false,
    });

    // THEN: solo cambia su estado de favorito
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: segunda.id },
      }),
    ).toEqual({
      ...segunda,
      favorito: false,
    });

    // THEN: las tres recuperan el orden original
    const despues = await servicio.listarRutasUsuario(token);

    expect(despues.map((ruta) => ruta.id)).toEqual([
      primera.id,
      segunda.id,
      tercera.id,
    ]);
    expect(despues.map((ruta) => ruta.favorito)).toEqual([false, false, false]);
  });

  it('EV27.6 · marca solo la ruta seleccionada entre rutas de tipos distintos', async () => {
    // GIVEN: dos rutas con los mismos lugares, pero tipos distintos
    const { usuario, token, casa, trabajo } = await prepararUsuario();

    const rapida = await prepararRuta(usuario.id, casa, trabajo, 'RAPIDA');
    const corta = await prepararRuta(usuario.id, casa, trabajo, 'CORTA');

    // WHEN: marca únicamente la ruta corta
    await servicio.marcarFavorito(token, corta.id);

    // THEN: la ruta corta queda marcada conservando sus demás datos
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: corta.id },
      }),
    ).toEqual({
      ...corta,
      favorito: true,
    });

    // THEN: la ruta rápida permanece intacta
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: rapida.id },
      }),
    ).toEqual(rapida);

    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: usuario.id },
      }),
    ).toBe(2);
  });

  it('EV27.7 · marcar una favorita no afecta a las rutas de otro usuario', async () => {
    // GIVEN: dos usuarios con sesión y rutas guardadas
    const ana = await prepararUsuario('ana@gmail.com');
    const manolo = await prepararUsuario('manolo@gmail.com');

    const rutaAna = await prepararRuta(ana.usuario.id, ana.casa, ana.trabajo);

    const primeraManolo = await prepararRuta(
      manolo.usuario.id,
      manolo.casa,
      manolo.trabajo,
      'RAPIDA',
    );
    const segundaManolo = await prepararRuta(
      manolo.usuario.id,
      manolo.casa,
      manolo.trabajo,
      'CORTA',
    );

    const listaManoloAntes = await servicio.listarRutasUsuario(manolo.token);

    // WHEN: Ana marca su ruta como favorita
    await servicio.marcarFavorito(ana.token, rutaAna.id);

    // THEN: la ruta de Ana queda marcada
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: rutaAna.id },
      }),
    ).toEqual({
      ...rutaAna,
      favorito: true,
    });

    // THEN: los datos y el orden de la lista de Manolo no cambian
    const listaManoloDespues = await servicio.listarRutasUsuario(manolo.token);

    expect(listaManoloDespues).toEqual(listaManoloAntes);
    expect(listaManoloDespues).toHaveLength(2);
    expect(listaManoloDespues.map((ruta) => ruta.id)).toEqual(
      expect.arrayContaining([primeraManolo.id, segundaManolo.id]),
    );

    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: primeraManolo.id },
      }),
    ).toEqual(primeraManolo);

    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: segundaManolo.id },
      }),
    ).toEqual(segundaManolo);
  });

  it('EI27.1 · una ruta no guardada no puede marcarse como favorita', async () => {
    // GIVEN: usuario con sesión y una referencia de ruta que no se ha guardado
    const { usuario, token } = await prepararUsuario();
    const idRutaNoGuardada = randomUUID();

    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: usuario.id },
      }),
    ).toBe(0);

    // WHEN + THEN: intenta marcarla como favorita
    await expect(
      servicio.marcarFavorito(token, idRutaNoGuardada),
    ).rejects.toThrow(RouteNotSavedException);

    // THEN: no se crea ni se marca ninguna ruta
    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: usuario.id },
      }),
    ).toBe(0);
  });

  it('EI27.2 · rechaza marcar como favorita una ruta eliminada', async () => {
    // GIVEN: usuario con sesión y una ruta que ya fue eliminada
    const { usuario, token, casa, trabajo } = await prepararUsuario();
    const eliminada = await prepararRuta(usuario.id, casa, trabajo);

    await bd.prisma.ruta.delete({
      where: { id: eliminada.id },
    });

    // Otra ruta permanece guardada y debe conservarse intacta
    const existente = await prepararRuta(usuario.id, casa, trabajo, 'CORTA');

    // WHEN + THEN: intenta marcar la ruta eliminada
    await expect(servicio.marcarFavorito(token, eliminada.id)).rejects.toThrow(
      RouteNotSavedException,
    );

    // THEN: no se recrea la ruta eliminada ni se modifica la existente
    expect(
      await bd.prisma.ruta.findUnique({
        where: { id: eliminada.id },
      }),
    ).toBeNull();

    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(guardadas).toEqual([existente]);
  });

  it('EI27.3 · rechaza marcar una ruta que ya es favorita', async () => {
    // GIVEN: usuario con sesión y una ruta ya favorita
    const { usuario, token, casa, trabajo } = await prepararUsuario();
    const favorita = await prepararRuta(
      usuario.id,
      casa,
      trabajo,
      'RAPIDA',
      true,
    );

    // WHEN + THEN: intenta marcarla de nuevo
    await expect(servicio.marcarFavorito(token, favorita.id)).rejects.toThrow(
      RouteAlreadyFavoriteException,
    );

    // THEN: se conserva la misma ruta sin modificar ni duplicar
    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
    });

    expect(guardadas).toEqual([favorita]);
  });

  it('EI27.4 · con cinco favoritas rechaza una sexta y conserva todas intactas', async () => {
    // GIVEN: usuario con sesión y cinco rutas favoritas
    const { usuario, token, casa, trabajo, aeropuerto } =
      await prepararUsuario();

    await prepararRuta(usuario.id, casa, trabajo, 'RAPIDA', true);
    await prepararRuta(usuario.id, casa, trabajo, 'CORTA', true);
    await prepararRuta(usuario.id, casa, trabajo, 'ECONOMICA', true);
    await prepararRuta(usuario.id, casa, trabajo, 'ECOLOGICA', true);
    await prepararRuta(usuario.id, casa, aeropuerto, 'RAPIDA', true);

    const sexta = await prepararRuta(usuario.id, casa, aeropuerto, 'CORTA');

    const antes = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
      orderBy: { id: 'asc' },
    });

    // WHEN + THEN: intenta marcar una sexta favorita
    await expect(servicio.marcarFavorito(token, sexta.id)).rejects.toThrow(
      RouteFavoriteLimitExceededException,
    );

    // THEN: todas las rutas conservan exactamente su estado anterior
    const despues = await bd.prisma.ruta.findMany({
      where: { idUsuario: usuario.id },
      orderBy: { id: 'asc' },
    });

    expect(despues).toEqual(antes);
    expect(despues.filter((ruta) => ruta.favorito)).toHaveLength(5);
    expect(despues.find((ruta) => ruta.id === sexta.id)).toMatchObject({
      favorito: false,
    });
  });

  it('EI27.5 · sin sesión no permite marcar ni desmarcar favoritas', async () => {
    // GIVEN: existen una ruta normal y una favorita
    const { usuario, casa, trabajo } = await prepararUsuario();

    const normal = await prepararRuta(usuario.id, casa, trabajo, 'RAPIDA');
    const favorita = await prepararRuta(
      usuario.id,
      casa,
      trabajo,
      'CORTA',
      true,
    );

    // WHEN + THEN: intenta marcar sin una sesión válida
    await expect(
      servicio.marcarFavorito('token-sin-sesion', normal.id),
    ).rejects.toThrow(NotLoggedInUserException);

    // WHEN + THEN: intenta desmarcar sin una sesión válida
    await expect(
      servicio.desmarcarFavorito('token-sin-sesion', favorita.id),
    ).rejects.toThrow(NotLoggedInUserException);

    // THEN: ambas rutas permanecen intactas
    expect(
      await bd.prisma.ruta.findUnique({ where: { id: normal.id } }),
    ).toEqual(normal);

    expect(
      await bd.prisma.ruta.findUnique({ where: { id: favorita.id } }),
    ).toEqual(favorita);
  });

  it('EI27.6 · no permite modificar favoritas de otro usuario', async () => {
    // GIVEN: Ana tiene sesión y Manolo tiene una ruta normal y una favorita
    const ana = await prepararUsuario('ana@gmail.com');
    const manolo = await prepararUsuario('manolo@gmail.com');

    const normal = await prepararRuta(
      manolo.usuario.id,
      manolo.casa,
      manolo.trabajo,
      'RAPIDA',
    );
    const favorita = await prepararRuta(
      manolo.usuario.id,
      manolo.casa,
      manolo.trabajo,
      'CORTA',
      true,
    );

    // WHEN + THEN: Ana intenta marcar la ruta normal de Manolo
    await expect(servicio.marcarFavorito(ana.token, normal.id)).rejects.toThrow(
      RouteNotSavedException,
    );

    // WHEN + THEN: Ana intenta desmarcar la favorita de Manolo
    await expect(
      servicio.desmarcarFavorito(ana.token, favorita.id),
    ).rejects.toThrow(RouteNotSavedException);

    // THEN: las rutas de Manolo permanecen intactas
    const guardadas = await bd.prisma.ruta.findMany({
      where: { idUsuario: manolo.usuario.id },
    });

    expect(guardadas).toHaveLength(2);
    expect(guardadas).toEqual(expect.arrayContaining([normal, favorita]));

    // THEN: no se crea ninguna ruta para Ana
    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: ana.usuario.id },
      }),
    ).toBe(0);
  });
});
