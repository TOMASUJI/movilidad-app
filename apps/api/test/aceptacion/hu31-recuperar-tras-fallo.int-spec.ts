// Prueba de aceptación de la HU31 · Recuperar tras un cierre involuntario

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  prepararBaseDatosPruebas,
  type BaseDatosPruebas,
} from '../support/base-datos-pruebas.js';
import {
    crearLugar,
  crearSesion,
  crearUsuario,
  vaciarBaseDatos,
} from '../support/datos-pruebas.js';

import type { EstadoAplicacion } from '../../src/estado/domain/estado-aplicacion.js';
import type { EstadoRepository } from '../../src/estado/application/ports/estado.repository.js';
import { PersistirEstadoObserver } from '../../src/estado/application/persistir-estado.observer.js';
import { EstadoService } from '../../src/estado/application/estado.service.js';
import { EstadoAplicacionObservable } from '../../src/estado/application/estado-aplicacion-observable.js';
import { PrismaEstadoRepository } from '../../src/estado/infrastructure/prisma-estado.repository.js';

import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';

import { RutasService } from '../../src/rutas/application/rutas.service.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import type { RutaCalculada } from '../../src/rutas/domain/ruta.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import {
  preciosCombustibleNoUsados,
  preciosElectricidadNoUsados,
} from '../support/precios-no-usados.js';

describe('HU31 · Recuperar tras un cierre involuntario', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;

  const estadoInicial: EstadoAplicacion = {
    tema: 'claro',
    mapa: {
      latitud: 40.4469,
      longitud: -3.7037,
      zoom: 12,
    },
  };

  function crearServicio(
    repositorio: EstadoRepository = new PrismaEstadoRepository(bd.prisma),
  ): EstadoService {
    const sesiones = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      new MemoriaRegistroProcesos(),
    );

    return new EstadoService(
      sesiones,
      repositorio,
      structuredClone(estadoInicial),
      (idUsuario) => [new PersistirEstadoObserver(idUsuario, repositorio)],
    );
  }

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
  });

  afterAll(async () => {
    if (bd) {
      await bd.cerrar();
    }
  });

  // ###### BLOQUE 3 ###### Escenarios

  it('EV31.3 · conserva el estado guardado y no persiste un cálculo interrumpido', async () => {
    // GIVEN: usuario con estado persistido y dos lugares registrados.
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

    const estadoGuardado: EstadoAplicacion = {
      tema: 'oscuro',
      mapa: {
        latitud: 40.4469,
        longitud: -3.7037,
        zoom: 16,
      },
    };

    await crearServicio().actualizar(token, estadoGuardado);

    let confirmarInicio!: () => void;
    const calculoIniciado = new Promise<void>((resolve) => {
      confirmarInicio = resolve;
    });

    let interrumpir!: (error: Error) => void;
    const calculoPendiente = new Promise<RutaCalculada>((_resolve, reject) => {
      interrumpir = reject;
    });

    const calculador: CalculadorRutas = {
      async calcular() {
        confirmarInicio();
        return calculoPendiente;
      },

      async calcularAlternativas() {
        throw new Error('Esta prueba no solicita alternativas');
      },
    };

    const sesiones = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      new MemoriaRegistroProcesos(),
    );

    const rutasService = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesiones,
      calculador,
      new FabricaEstrategiaCoste(
        preciosCombustibleNoUsados,
        preciosElectricidadNoUsados,
      ),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      { buscar: async () => null },
    );

    // WHEN: empieza el cálculo y se interrumpe antes de obtener un resultado.
    const solicitud = rutasService.calcularRuta(token, {
      origen: { tipo: 'lugar', idLugar: casa.id },
      destino: { tipo: 'lugar', idLugar: trabajo.id },
      modo: 'A_PIE',
    });

    const interrupcion = new Error('Cálculo interrumpido');
    const comprobacion = expect(solicitud).rejects.toThrow(interrupcion);

    await calculoIniciado;
    interrumpir(interrupcion);
    await comprobacion;

    const resultado = await crearServicio().recuperar(token);

    // THEN: recupera el estado válido y no hay una ruta parcial guardada.
    expect(resultado).toEqual({
      estado: estadoGuardado,
      origen: 'PERSISTIDO',
      aviso: null,
    });

    expect(
      await bd.prisma.ruta.count({
        where: { idUsuario: usuario.id },
      }),
    ).toBe(0);

    expect(
      await bd.prisma.lugar.findMany({
        where: { idUsuario: usuario.id },
        orderBy: { nombre: 'asc' },
      }),
    ).toEqual([casa, trabajo]);
  });

  it('EV31.4 · recupera el mismo estado tras dos reinicios consecutivos', async () => {
    // GIVEN: usuario con un estado guardado correctamente.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    const estadoGuardado: EstadoAplicacion = {
      tema: 'oscuro',
      mapa: {
        latitud: 39.9864,
        longitud: -0.0513,
        zoom: 16,
      },
    };

    await crearServicio().actualizar(token, estadoGuardado);

    // WHEN: recupera el estado tras dos reinicios sin nuevos guardados.
    const primeraRecuperacion = await crearServicio().recuperar(token);
    const segundaRecuperacion = await crearServicio().recuperar(token);

    // THEN: ambas recuperaciones mantienen el último estado válido.
    const esperado = {
      estado: estadoGuardado,
      origen: 'PERSISTIDO',
      aviso: null,
    };

    expect(primeraRecuperacion).toEqual(esperado);
    expect(segundaRecuperacion).toEqual(esperado);

    expect(
      await new PrismaEstadoRepository(bd.prisma).cargar(usuario.id),
    ).toEqual({
      version: 1,
      estado: estadoGuardado,
    });
  });

  it('EI31.1 · pierde los cambios en memoria y recupera únicamente lo persistido', async () => {
    // GIVEN: un estado guardado y cambios posteriores que no se persisten.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    const estadoGuardado: EstadoAplicacion = {
      tema: 'oscuro',
      mapa: {
        latitud: 39.9864,
        longitud: -0.0513,
        zoom: 16,
      },
    };

    await crearServicio().actualizar(token, estadoGuardado);

    // Sin observador de persistencia: estos cambios quedan solo en memoria.
    const estadoEnMemoria = new EstadoAplicacionObservable(estadoGuardado);
    const cambioNoGuardado: EstadoAplicacion = {
      tema: 'claro',
      mapa: {
        latitud: 40.4147,
        longitud: -3.6836,
        zoom: 18,
      },
    };

    await estadoEnMemoria.actualizar(cambioNoGuardado);
    expect(estadoEnMemoria.obtenerEstado()).toEqual(cambioNoGuardado);

    // WHEN: reinicia sin guardar los cambios que estaban en memoria.
    const resultado = await crearServicio().recuperar(token);

    // THEN: recupera exclusivamente el último estado persistido.
    expect(resultado).toEqual({
      estado: estadoGuardado,
      origen: 'PERSISTIDO',
      aviso: null,
    });
  });

  it('EI31.4 · si falla un nuevo guardado recupera el último estado persistido válido', async () => {
    // GIVEN: usuario con un estado guardado correctamente.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    const ultimoEstadoValido: EstadoAplicacion = {
      tema: 'oscuro',
      mapa: {
        latitud: 39.9864,
        longitud: -0.0513,
        zoom: 16,
      },
    };

    await crearServicio().actualizar(token, ultimoEstadoValido);

    const repositorioReal = new PrismaEstadoRepository(bd.prisma);
    const falloGuardado = new Error('Guardado interrumpido');

    const repositorioConFallo: EstadoRepository = {
      cargar(idUsuario) {
        return repositorioReal.cargar(idUsuario);
      },

      async guardar() {
        throw falloGuardado;
      },
    };

    const cambioNoGuardado: EstadoAplicacion = {
      tema: 'claro',
      mapa: {
        latitud: 40.4147,
        longitud: -3.6836,
        zoom: 18,
      },
    };

    // WHEN: el siguiente guardado falla y la aplicación vuelve a iniciarse.
    await expect(
      crearServicio(repositorioConFallo).actualizar(token, cambioNoGuardado),
    ).rejects.toThrow(falloGuardado);

    const nuevaInstancia = crearServicio();
    const resultado = await nuevaInstancia.recuperar(token);

    // THEN: recupera el estado anterior, sin incorporar el cambio fallido.
    expect(resultado).toEqual({
      estado: ultimoEstadoValido,
      origen: 'PERSISTIDO',
      aviso: null,
    });

    expect(await repositorioReal.cargar(usuario.id)).toEqual({
      version: 1,
      estado: ultimoEstadoValido,
    });
  });
});
