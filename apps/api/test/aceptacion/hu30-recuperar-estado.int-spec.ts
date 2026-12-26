// Prueba de aceptación de la HU30 · Recuperar estado de la aplicación

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  prepararBaseDatosPruebas,
  type BaseDatosPruebas,
} from '../support/base-datos-pruebas.js';
import {
  crearRutaGuardada,
  crearLugar,
  crearSesion,
  crearUsuario,
  crearVehiculo,
  vaciarBaseDatos,
} from '../support/datos-pruebas.js';

import type { EstadoAplicacion } from '../../src/estado/domain/estado-aplicacion.js';
import { EstadoService } from '../../src/estado/application/estado.service.js';
import { PrismaEstadoRepository } from '../../src/estado/infrastructure/prisma-estado.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import type { EstadoRepository } from '../../src/estado/application/ports/estado.repository.js';

import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

describe('HU30 · Recuperar estado de la aplicación', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: EstadoService;

  // Valores exclusivos de las pruebas, pendientes de los definitivos del equipo.
  const estadoInicial: EstadoAplicacion = {
    tema: 'claro',
    idioma: 'es',
    metodoPredeterminado: 'A_PIE',
    idVehiculoPredeterminado: null,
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
    );
  }

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    servicio = crearServicio();
  });

  afterAll(async () => {
    if (bd) {
      await bd.cerrar();
    }
  });

  // ###### BLOQUE 3 ###### Escenarios
  it('EV30.1 · conserva los lugares y vehículos al recuperar el estado', async () => {
    // GIVEN: usuario con contenidos y preferencias de un uso anterior.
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

    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '1234QWR',
      marca: 'Toyota',
      modelo: 'Yaris',
      motor: '1,5 L gasolina',
      tipoMotor: 'GASOLINA',
      consumo: 6,
    });

    const estadoGuardado: EstadoAplicacion = {
      ...structuredClone(estadoInicial),
      tema: 'oscuro',
      metodoPredeterminado: 'COCHE',
      idVehiculoPredeterminado: vehiculo.id,
      mapa: {
        latitud: 40.4147,
        longitud: -3.6836,
        zoom: 15,
      },
    };

    await servicio.actualizar(token, estadoGuardado);

    // WHEN: reinicia los servicios y consulta el estado y sus contenidos.
    const resultado = await crearServicio().recuperar(token);

    const lugares = await new PrismaLugarRepository(bd.prisma).listarDeUsuario(
      usuario.id,
    );

    const vehiculos = await new PrismaVehiculoRepository(
      bd.prisma,
    ).listarDeUsuario(usuario.id);

    // THEN: recupera las preferencias y los contenidos permanecen intactos.
    expect(resultado).toEqual({
      estado: estadoGuardado,
      origen: 'PERSISTIDO',
      aviso: null,
    });

    expect(lugares).toEqual([casa]);
    expect(vehiculos).toEqual([vehiculo]);
  });

  it('EV30.2 · conserva las rutas guardadas y sus favoritos al reiniciar', async () => {
    // GIVEN: usuario con dos rutas guardadas, una de ellas favorita.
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

    const rapida = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'A_PIE',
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

    const corta = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      modo: 'A_PIE',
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

    await servicio.actualizar(token, structuredClone(estadoInicial));

    // WHEN: reinicia y consulta sus rutas después de recuperar el estado.
    const resultado = await crearServicio().recuperar(token);
    const rutas = await new PrismaRutaRepository(bd.prisma).listarPorUsuario(
      usuario.id,
    );

    // THEN: conserva ambas rutas intactas, con la favorita primero.
    expect(resultado).toEqual({
      estado: estadoInicial,
      origen: 'PERSISTIDO',
      aviso: null,
    });

    expect(rutas).toEqual([corta, rapida]);
  });

  it('EV30.3 · recupera el vehículo y el método predeterminados', async () => {
    // GIVEN: usuario con un vehículo seleccionado como predeterminado.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '1234QWR',
      marca: 'Toyota',
      modelo: 'Yaris',
      motor: '1,5 L gasolina',
      tipoMotor: 'GASOLINA',
      consumo: 6,
    });

    const estadoGuardado: EstadoAplicacion = {
      ...structuredClone(estadoInicial),
      metodoPredeterminado: 'COCHE',
      idVehiculoPredeterminado: vehiculo.id,
    };

    await servicio.actualizar(token, estadoGuardado);

    // WHEN: vuelve a iniciar y recupera su estado.
    const nuevaInstancia = crearServicio();
    const resultado = await nuevaInstancia.recuperar(token);

    // THEN: conserva el vehículo y el método elegidos.
    expect(resultado).toEqual({
      estado: estadoGuardado,
      origen: 'PERSISTIDO',
      aviso: null,
    });

    // El vehículo referenciado sigue perteneciendo al usuario.
    expect(
      await bd.prisma.vehiculo.findUnique({
        where: { id: resultado.estado.idVehiculoPredeterminado! },
      }),
    ).toMatchObject({
      id: vehiculo.id,
      idUsuario: usuario.id,
      marca: 'Toyota',
      modelo: 'Yaris',
    });
  });

  it('EV30.4 · recupera las preferencias y la posición del mapa al reiniciar', async () => {
    // GIVEN: usuario autenticado que ha cambiado su configuración.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    const estadoGuardado: EstadoAplicacion = {
      ...structuredClone(estadoInicial),
      tema: 'oscuro',
      idioma: 'ca',
      metodoPredeterminado: 'BICICLETA',
      mapa: {
        latitud: 39.9864,
        longitud: -0.0513,
        zoom: 16,
      },
    };

    await servicio.actualizar(token, estadoGuardado);

    // WHEN: vuelve a iniciar con una instancia nueva, sin el estado en memoria.
    const nuevaInstancia = crearServicio();
    const resultado = await nuevaInstancia.recuperar(token);

    // THEN: recupera los valores persistidos de la sesión anterior.
    expect(resultado).toEqual({
      estado: estadoGuardado,
      origen: 'PERSISTIDO',
      aviso: null,
    });
  });

  it('EV30.5 · cada usuario recupera únicamente su propio estado', async () => {
    // GIVEN: dos usuarios con sesión iniciada y configuraciones diferentes.
    const ana = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const manolo = await crearUsuario(bd.prisma, {
      correo: 'manolo@gmail.com',
    });

    const tokenAna = await crearSesion(bd.prisma, ana.id);
    const tokenManolo = await crearSesion(bd.prisma, manolo.id);

    const estadoAna: EstadoAplicacion = {
      ...structuredClone(estadoInicial),
      tema: 'oscuro',
      idioma: 'ca',
      mapa: {
        latitud: 39.9864,
        longitud: -0.0513,
        zoom: 16,
      },
    };

    const estadoManolo: EstadoAplicacion = {
      ...structuredClone(estadoInicial),
      tema: 'claro',
      idioma: 'es',
      metodoPredeterminado: 'BICICLETA',
      mapa: {
        latitud: 40.4147,
        longitud: -3.6836,
        zoom: 14,
      },
    };

    await servicio.actualizar(tokenAna, estadoAna);
    await servicio.actualizar(tokenManolo, estadoManolo);

    // WHEN: ambos recuperan su configuración desde una instancia nueva.
    const nuevaInstancia = crearServicio();
    const resultadoAna = await nuevaInstancia.recuperar(tokenAna);
    const resultadoManolo = await nuevaInstancia.recuperar(tokenManolo);

    // THEN: cada uno recibe sus propios valores, sin mezclar estados.
    expect(resultadoAna).toEqual({
      estado: estadoAna,
      origen: 'PERSISTIDO',
      aviso: null,
    });

    expect(resultadoManolo).toEqual({
      estado: estadoManolo,
      origen: 'PERSISTIDO',
      aviso: null,
    });
  });

  it('EV30.6 · si la sesión se ha cerrado exige iniciar sesión de nuevo', async () => {
    // GIVEN: usuario con estado persistido que posteriormente cierra sesión.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    await servicio.actualizar(token, structuredClone(estadoInicial));

    await bd.prisma.sesion.delete({
      where: { token },
    });

    // WHEN: vuelve a abrir la aplicación e intenta usar la sesión anterior.
    const nuevaInstancia = crearServicio();

    // THEN: exige autenticarse de nuevo.
    await expect(nuevaInstancia.recuperar(token)).rejects.toThrow(
      NotLoggedInUserException,
    );
  });

  it('EI30.1 · en el primer uso carga la configuración inicial sin aviso', async () => {
    // GIVEN: usuario con sesión iniciada y sin estado persistido.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    // WHEN: inicia la aplicación.
    const resultado = await servicio.recuperar(token);

    // THEN: recibe la configuración inicial sin avisos de error.
    expect(resultado).toEqual({
      estado: estadoInicial,
      origen: 'INICIAL',
      aviso: null,
    });
  });

  it('EI30.2 · con datos corruptos carga la configuración inicial y devuelve un aviso', async () => {
    // GIVEN: usuario autenticado cuyos datos guardados están incompletos.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    const repositorioCorrupto: EstadoRepository = {
      async cargar() {
        return {
          version: 1,
          estado: {
            tema: 'oscuro',
            mapa: {
              latitud: 'dato-no-numerico',
            },
          },
        };
      },

      async guardar() {
        throw new Error('Recuperar el estado no debe sobrescribir los datos');
      },
    };

    const servicioConDatosCorruptos = crearServicio(repositorioCorrupto);

    // WHEN: inicia la aplicación e intenta recuperar el estado.
    const resultado = await servicioConDatosCorruptos.recuperar(token);

    // THEN: obtiene los valores iniciales y un aviso, sin abortar la recuperación.
    expect(resultado).toEqual({
      estado: estadoInicial,
      origen: 'INICIAL',
      aviso: 'DATOS_CORRUPTOS',
    });
  });

  it('EI30.3 · con una versión incompatible carga la configuración inicial y devuelve un aviso', async () => {
    // GIVEN: usuario autenticado con estado guardado en un formato antiguo.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    const repositorioVersionAntigua: EstadoRepository = {
      async cargar() {
        return {
          version: 0,
          estado: structuredClone(estadoInicial),
        };
      },

      async guardar() {
        throw new Error('Recuperar el estado no debe sobrescribir los datos');
      },
    };

    const servicioVersionAntigua = crearServicio(repositorioVersionAntigua);

    // WHEN: intenta recuperar el estado al iniciar.
    const resultado = await servicioVersionAntigua.recuperar(token);

    // THEN: utiliza la configuración inicial e informa de la incompatibilidad.
    expect(resultado).toEqual({
      estado: estadoInicial,
      origen: 'INICIAL',
      aviso: 'VERSION_INCOMPATIBLE',
    });
  });

  it('EI30.4 · si el almacenamiento no está disponible carga la configuración inicial y devuelve un aviso', async () => {
    // GIVEN: usuario autenticado y almacenamiento del estado inaccesible.
    const usuario = await crearUsuario(bd.prisma, {
      correo: 'ana@gmail.com',
    });
    const token = await crearSesion(bd.prisma, usuario.id);

    const repositorioNoDisponible: EstadoRepository = {
      async cargar() {
        throw new Error('Almacenamiento no disponible');
      },

      async guardar() {
        throw new Error('Recuperar el estado no debe intentar guardarlo');
      },
    };

    const servicioSinAlmacenamiento = crearServicio(repositorioNoDisponible);

    // WHEN: intenta recuperar el estado al iniciar.
    const resultado = await servicioSinAlmacenamiento.recuperar(token);

    // THEN: obtiene los valores iniciales y un aviso sin abortar el inicio.
    expect(resultado).toEqual({
      estado: estadoInicial,
      origen: 'INICIAL',
      aviso: 'ALMACENAMIENTO_NO_DISPONIBLE',
    });
  });

  it('EI30.5 · sin sesión válida no permite recuperar el estado', async () => {
    // GIVEN: no existe una sesión asociada al token.
    const token = 'token-sin-sesion';

    // WHEN + THEN: intenta recuperar el estado sin autenticarse.
    await expect(servicio.recuperar(token)).rejects.toThrow(
      NotLoggedInUserException,
    );
  });
});
