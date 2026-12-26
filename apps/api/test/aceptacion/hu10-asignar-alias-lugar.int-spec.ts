// Prueba de aceptación de la HU10 · Asignar un alias a un lugar de interés

// ###### BLOQUE 1 ###### Imports
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { LugaresService } from '../../src/lugares/application/lugares.service.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import {
  AliasAlreadyInUseException,
  InvalidAliasException,
  PlaceNotFoundException,
} from '../../src/lugares/domain/excepciones.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';

describe('HU10 · Asignar alias a un lugar de interés', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: LugaresService;

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    const procesos = new MemoriaRegistroProcesos();
    const sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      procesos,
    );
    const geocodificadorMock: Geocodificador = {
      async buscar(toponimo) {
        return { nombre: toponimo, latitud: 40.4, longitud: -3.7 };
      },
    };

    servicio = new LugaresService(
      new PrismaLugarRepository(bd.prisma),
      sesion,
      geocodificadorMock,
      procesos,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Ayuda
  const lugaresDe = (idUsuario: string) =>
    bd.prisma.lugar.findMany({ where: { idUsuario } });

  const buscarLugar = (id: string) =>
    bd.prisma.lugar.findUnique({ where: { id } });

  const usuarioConSesion = async (correo = 'ana@gmail.com') => {
    const usuario = await crearUsuario(bd.prisma, { correo });
    const token = await crearSesion(bd.prisma, usuario.id);
    return { usuario, token };
  };

  // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV10.1 · asigna el alias "Casa" a un lugar de interés', async () => {
    // GIVEN: usuario con sesión iniciada y dos lugares de interés guardados
    const { usuario, token } = await usuarioConSesion();
    const lugarTeruel = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
    });
    const lugarBetancourt = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Agustín de Betancourt, 4, Chamberí, Madrid',
      latitud: 40.443333,
      longitud: -3.694077,
    });

    // WHEN: asigna el alias "Casa" al lugar de C/ de Teruel
    const actualizado = await servicio.asignarAlias(token, lugarTeruel.id, 'Casa');

    // THEN: el lugar tiene el alias "Casa" y el otro lugar permanece sin alias
    expect(actualizado).toMatchObject({
      id: lugarTeruel.id,
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      alias: 'Casa',
    });

    const guardados = await lugaresDe(usuario.id);
    expect(guardados).toHaveLength(2);
    expect(guardados.find((l) => l.id === lugarTeruel.id)?.alias).toBe('Casa');
    expect(guardados.find((l) => l.id === lugarBetancourt.id)?.alias).toBeNull();
  });

  it('EV10.2 · cambia un alias ya existente', async () => {
    // GIVEN: usuario con sesión iniciada y un lugar con el alias "Casa"
    const { usuario, token } = await usuarioConSesion();
    const lugar = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
      alias: 'Casa',
    });

    // WHEN: cambia el alias por "Casa Playa"
    const actualizado = await servicio.asignarAlias(token, lugar.id, 'Casa Playa');

    // THEN: se actualiza al nuevo alias conservando el nombre original
    expect(actualizado.alias).toBe('Casa Playa');
    expect((await buscarLugar(lugar.id))?.alias).toBe('Casa Playa');
  });

  it('EV10.3 · quita el alias y vuelve a mostrarse solo la dirección', async () => {
    // GIVEN: usuario con sesión iniciada y un lugar con alias "Casa"
    const { usuario, token } = await usuarioConSesion();
    const lugar = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
      alias: 'Casa',
    });

    // WHEN: quita el alias pasando null
    const actualizado = await servicio.asignarAlias(token, lugar.id, null);

    // THEN: el alias pasa a null y se mantiene la dirección original
    expect(actualizado).toMatchObject({
      id: lugar.id,
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      alias: null,
    });
    expect((await buscarLugar(lugar.id))?.alias).toBeNull();
  });

  it('EV10.4 · asigna un alias a un lugar favorito y sigue siendo favorito', async () => {
    // GIVEN: usuario con sesión iniciada y un lugar marcado como favorito
    const { usuario, token } = await usuarioConSesion();
    const lugar = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
      favorito: true,
    });

    // WHEN: le asigna el alias "Casa"
    const actualizado = await servicio.asignarAlias(token, lugar.id, 'Casa');

    // THEN: guarda el alias y mantiene favorito en true
    expect(actualizado).toMatchObject({ alias: 'Casa', favorito: true });
    expect(await buscarLugar(lugar.id)).toMatchObject({ alias: 'Casa', favorito: true });
  });

  it('EV10.5 · acepta un alias con la longitud máxima permitida (50 caracteres)', async () => {
    // GIVEN: usuario con sesión iniciada y un lugar sin alias
    const { usuario, token } = await usuarioConSesion();
    const lugar = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
    });
    const aliasMaximo = 'A'.repeat(50);

    // WHEN: asigna un alias de exactamente 50 caracteres
    const actualizado = await servicio.asignarAlias(token, lugar.id, aliasMaximo);

    // THEN: el alias queda guardado correctamente
    expect(actualizado.alias).toBe(aliasMaximo);
    expect((await buscarLugar(lugar.id))?.alias).toBe(aliasMaximo);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI10.1 · rechaza asignar alias a un lugar que no es lugar de interés del usuario', async () => {
    // GIVEN: Ana tiene dos lugares guardados y "C. de Tenerife, 51" pertenece a otro usuario (o no existe)
    const ana = await usuarioConSesion('ana@gmail.com');
    const manolo = await usuarioConSesion('manolo@gmail.com');
    await crearLugar(bd.prisma, ana.usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
    });
    await crearLugar(bd.prisma, ana.usuario.id, {
      nombre: 'C/ de Agustín de Betancourt, 4, Chamberí, Madrid',
      latitud: 40.443333,
      longitud: -3.694077,
    });
    const lugarOtroUsuario = await crearLugar(bd.prisma, manolo.usuario.id, {
      nombre: 'C. de Tenerife, 51',
      latitud: 40.4512,
      longitud: -3.7021,
    });

    // WHEN + THEN: intentar poner "Casa Mamá" a un lugar inexistente o de otro usuario lanza PlaceNotFoundException
    await expect(
      servicio.asignarAlias(ana.token, randomUUID(), 'Casa Mamá'),
    ).rejects.toThrow(PlaceNotFoundException);

    await expect(
      servicio.asignarAlias(ana.token, lugarOtroUsuario.id, 'Casa Mamá'),
    ).rejects.toThrow(PlaceNotFoundException);

    expect((await buscarLugar(lugarOtroUsuario.id))?.alias).toBeNull();
  });

  it.each([
    { caso: 'vacío', alias: '' },
    { caso: 'solo espacios', alias: '   ' },
  ])('EI10.2 · rechaza un alias $caso', async ({ alias }) => {
    // GIVEN: usuario con sesión iniciada y un lugar con alias previo
    const { usuario, token } = await usuarioConSesion();
    const lugar = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
      alias: 'Casa',
    });

    // WHEN + THEN: lanza InvalidAliasException y conserva el alias anterior
    await expect(
      servicio.asignarAlias(token, lugar.id, alias),
    ).rejects.toThrow(InvalidAliasException);
    expect((await buscarLugar(lugar.id))?.alias).toBe('Casa');
  });

  it('EI10.3 · rechaza un alias más largo que el máximo permitido (51 caracteres)', async () => {
    // GIVEN: usuario con sesión iniciada y un lugar sin alias
    const { usuario, token } = await usuarioConSesion();
    const lugar = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
    });

    // WHEN + THEN: supera los 50 caracteres y lanza InvalidAliasException
    await expect(
      servicio.asignarAlias(token, lugar.id, 'A'.repeat(51)),
    ).rejects.toThrow(InvalidAliasException);
    expect((await buscarLugar(lugar.id))?.alias).toBeNull();
  });

  it('EI10.4 · rechaza un alias ya usado en otro lugar del mismo usuario', async () => {
    // GIVEN: usuario con sesión iniciada y dos lugares, el primero con alias "Casa"
    const { usuario, token } = await usuarioConSesion();
    const lugarCasa = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
      alias: 'Casa',
    });
    const lugarTrabajo = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Agustín de Betancourt, 4, Chamberí, Madrid',
      latitud: 40.443333,
      longitud: -3.694077,
    });

    // WHEN + THEN: intentar asignar "Casa" al segundo lugar lanza AliasAlreadyInUseException
    await expect(
      servicio.asignarAlias(token, lugarTrabajo.id, 'Casa'),
    ).rejects.toThrow(AliasAlreadyInUseException);
    expect((await buscarLugar(lugarCasa.id))?.alias).toBe('Casa');
    expect((await buscarLugar(lugarTrabajo.id))?.alias).toBeNull();
  });

  it.each([
    { caso: 'arroba y símbolos', alias: 'Casa @#$!' },
    { caso: 'barras', alias: 'Trabajo/Oficina' },
    { caso: 'etiquetas HTML', alias: '<Casa>' },
  ])('EI10.5 · rechaza un alias con caracteres no permitidos ($caso)', async ({ alias }) => {
    // GIVEN: usuario con sesión iniciada y un lugar sin alias
    const { usuario, token } = await usuarioConSesion();
    const lugar = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
    });

    // WHEN + THEN: lanza InvalidAliasException y no guarda el alias
    await expect(
      servicio.asignarAlias(token, lugar.id, alias),
    ).rejects.toThrow(InvalidAliasException);
    expect((await buscarLugar(lugar.id))?.alias).toBeNull();
  });

  it('EI10.6 · rechaza asignar alias sin sesión iniciada', async () => {
    // GIVEN: existe un usuario y un lugar, pero no hay sesión iniciada
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const lugar = await crearLugar(bd.prisma, usuario.id, {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.773534,
      longitud: -0.153659,
    });

    // WHEN + THEN: un token inexistente lanza NotLoggedInUserException
    await expect(
      servicio.asignarAlias('token-sin-sesion', lugar.id, 'Casa'),
    ).rejects.toThrow(NotLoggedInUserException);
    expect((await buscarLugar(lugar.id))?.alias).toBeNull();
  });
});
