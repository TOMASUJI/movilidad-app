// Prueba de aceptación de la HU25 · Favoritos de lugares de interés

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { LugaresService } from '../../src/lugares/application/lugares.service.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { PlaceNotFoundException } from '../../src/lugares/domain/excepciones.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

describe('HU25 · Favoritos de lugares de interés', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: LugaresService;

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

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
    servicio = new LugaresService(new PrismaLugarRepository(bd.prisma), sesion, geocodificadorQueNoSeUsa, procesos);
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo (los de la issue)
  const casa = { nombre: 'Cuatro Caminos', alias: 'Casa', latitud: 40.4469, longitud: -3.7037 };
  const trabajo = { nombre: 'Nuevos Ministerios', alias: 'Trabajo', latitud: 40.4466, longitud: -3.6919 };
  const tenerife = { nombre: 'C. de Tenerife, 51', latitud: 40.4585, longitud: -3.7041 };

  // ###### BLOQUE 4 ###### Escenarios
  it('EV25.1 · marca Casa como favorito y aparece el primero al listar', async () => {
    // GIVEN: Ana con sesión y sus lugares Trabajo y Casa (Casa dado de alta el último)
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    await crearLugar(bd.prisma, ana.id, trabajo);
    const lugarCasa = await crearLugar(bd.prisma, ana.id, casa);

    // WHEN: marca Casa como favorito
    await servicio.marcarFavorito(token, lugarCasa.id);

    // THEN: Casa queda como favorito y es el primero de la lista
    const lista = await servicio.listar(token);
    expect(lista[0]).toMatchObject({ id: lugarCasa.id, favorito: true });
    expect(lista[1]).toMatchObject({ nombre: trabajo.nombre, favorito: false });
  });

  it('EI25.1 · un lugar que el usuario no tiene dado de alta, PlaceNotFoundException', async () => {
    // GIVEN: Ana con sesión no tiene "C. de Tenerife, 51"; es de Manolo
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    const manolo = await crearUsuario(bd.prisma, { correo: 'manolo@gmail.com' });
    const lugarDeManolo = await crearLugar(bd.prisma, manolo.id, tenerife);

    // WHEN + THEN: Ana intenta marcarlo como favorito
    await expect(servicio.marcarFavorito(token, lugarDeManolo.id)).rejects.toThrow(PlaceNotFoundException);

    // THEN: el lugar no se marca como favorito
    expect(await bd.prisma.lugar.findUnique({ where: { id: lugarDeManolo.id } })).toMatchObject({ favorito: false });
  });

  it('EI25.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: Ana tiene Casa, pero el token no es de ninguna sesión
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const lugarCasa = await crearLugar(bd.prisma, ana.id, casa);

    // WHEN + THEN
    await expect(servicio.marcarFavorito('token-que-no-existe', lugarCasa.id)).rejects.toThrow(NotLoggedInUserException);

    // THEN: Casa no se marca como favorito
    expect(await bd.prisma.lugar.findUnique({ where: { id: lugarCasa.id } })).toMatchObject({ favorito: false });
  });
});
