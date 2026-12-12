// Prueba de aceptación de la HU08 · Listar lugares de interés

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
import { LugaresService } from '../../src/lugares/application/lugares.service.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { NoPlacesOfInterestException } from '../../src/lugares/domain/excepciones.js';

describe('HU08 · Listar lugares de interés', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: LugaresService;

  // La HU08 no usa la geocodificación: basta con uno que no encuentra nada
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
    servicio = new LugaresService(
      new PrismaLugarRepository(bd.prisma),
      sesion,
      geocodificadorQueNoSeUsa,
      procesos,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo (los de la issue)
  const teruel = {
    nombre: 'C/ de Teruel, 15',
    latitud: 40.4497,
    longitud: -3.7031,
  };
  const betancourt = {
    nombre: 'C/ de Agustín de Betancourt, 4',
    latitud: 40.443333,
    longitud: -3.694077,
  };
  const retiro = {
    nombre: 'Parque de El Retiro',
    latitud: 40.4153,
    longitud: -3.6845,
  };

  // ###### BLOQUE 4 ###### Escenario válido
  it('EV8.1 · un usuario con sesión ve sus lugares de interés', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y lugares = ["C/ de Teruel, 15", "C/ de Agustín de Betancourt, 4"];
    //        manolo@gmail.com tiene el "Parque de El Retiro"
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    await crearLugar(bd.prisma, ana.id, teruel);
    await crearLugar(bd.prisma, ana.id, betancourt);
    const manolo = await crearUsuario(bd.prisma, {
      correo: 'manolo@gmail.com',
    });
    await crearLugar(bd.prisma, manolo.id, retiro);

    // WHEN: ana entra en la pestaña de lugares de interés
    const lista = await servicio.listar(token);

    // THEN: ve sus dos lugares, y no el de manolo
    expect(lista).toHaveLength(2);
    expect(lista.map((l) => l.nombre)).toEqual(
      expect.arrayContaining([teruel.nombre, betancourt.nombre]),
    );
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI8.1 · un usuario sin lugares de interés, NoPlacesOfInterestException', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y sin lugares
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);

    // WHEN + THEN: al pedir la lista salta la excepción
    await expect(servicio.listar(token)).rejects.toThrow(
      NoPlacesOfInterestException,
    );
  });

  it('EI8.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: nadie tiene la sesión iniciada
    // WHEN + THEN: pedir la lista con un token que no es de ninguna sesión lanza la excepción
    await expect(servicio.listar('token-sin-sesion')).rejects.toThrow(
      NotLoggedInUserException,
    );
  });
});
