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

import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { NoSavedRoutesException } from '../../src/rutas/domain/excepciones.js';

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
      new FabricaEstrategiaCoste(),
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

    it('EV23.1 · muestra la ruta guardada del usuario', async () => {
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
});