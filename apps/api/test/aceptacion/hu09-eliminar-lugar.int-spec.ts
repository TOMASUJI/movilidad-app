// Prueba de aceptación de la HU09 · Eliminar lugar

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
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import {
  PlaceInSavedRouteException,
  UsingPlaceException,
} from '../../src/lugares/domain/excepciones.js';
import { LugaresService } from '../../src/lugares/application/lugares.service.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import type { DatosLugar } from '../../src/lugares/domain/lugar.js';

describe('HU09 · Eliminar lugar', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: LugaresService;
  let procesos: MemoriaRegistroProcesos; 


// La HU09 no usa la geocodificación: basta con uno que no encuentra nada
  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };


  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    procesos = new MemoriaRegistroProcesos();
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
      procesos
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo y ayuda
  const teruel: DatosLugar = {
    nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
    latitud: 39.7661,
    longitud: -0.1683,
  };
  const betancourt: DatosLugar = {
    nombre: 'C/ de Agustín de Betancourt, 4, Chamberí, Madrid',
    latitud: 40.4436,
    longitud: -3.6939,
  };

  // Lee de la base de datos los lugares guardados de un usuario (para los THEN)
  const lugaresDe = (idUsuario: string) =>
    bd.prisma.lugar.findMany({ where: { idUsuario } });

  // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV9.1 · un usuario con sesión elimina un lugar que no está en uso', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y lugares =  [“C/ de Teruel, 15, Playa de Xilxes, Castellón”,
    // “C/ de Agustín de Betancourt, 4, Chamberí, Madrid”]
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const lugarTeruel = await crearLugar(bd.prisma, usuario.id, teruel);
    await crearLugar(bd.prisma, usuario.id, betancourt);

    // WHEN: elimina “C/ de Teruel, 15, Playa de Xilxes, Castellón"
    await servicio.eliminarLugar(token, lugarTeruel.id);

    // THEN: solo se queda “C/ de Agustín de Betancourt, 4, Chamberí, Madrid”
    const restantes = await lugaresDe(usuario.id);
    expect(restantes).toHaveLength(1);
    expect(restantes[0].nombre).toBe(betancourt.nombre);
  });

  it('EV9.2 · un usuario con sesión elimina su único lugar', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y un único lugar [“C/ de Agustín de Betancourt, 4, Chamberí, Madrid”]
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const lugarBetancourt = await crearLugar(bd.prisma, usuario.id, betancourt);

    // WHEN: elimina C/ de Agustín de Betancourt, 4, Chamberí, Madrid
    await servicio.eliminarLugar(token, lugarBetancourt.id);

    // THEN: se queda sin lugares
    expect(await lugaresDe(usuario.id)).toHaveLength(0);
  });

  it('EV9.3 · un usuario con sesión elimina un lugar con alias', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, con estos lugares guardados  
    // [“C/ de Teruel, 15, Playa de Xilxes, Castellón”, “C/ de Agustín de Betancourt, 4, Chamberí, Madrid” con alias Trabajo]
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearLugar(bd.prisma, usuario.id, teruel);
    const lugarBetancourt = await crearLugar(bd.prisma, usuario.id, {
      ...betancourt,
      alias: 'Trabajo',
    });

    // WHEN: elimina el C/ de Agustín de Betancourt, 4, Chamberí, Madrid
    await servicio.eliminarLugar(token, lugarBetancourt.id);

    // THEN: se elimina también el alias
    const restantes = await lugaresDe(usuario.id);
    expect(restantes).toHaveLength(1);
    expect(restantes[0].nombre).toBe(teruel.nombre);
  });

  it('EV9.4 · un usuario con sesión elimina un lugar favorito', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, con estos lugares guardados  
    // [“C/ de Teruel, 15, Playa de Xilxes, Castellón”, “C/ de Agustín de Betancourt, 4, Chamberí, Madrid” siendo favorito]
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearLugar(bd.prisma, usuario.id, teruel);
    const lugarBetancourt = await crearLugar(bd.prisma, usuario.id, {
      ...betancourt,
      favorito: true,
    });

    // WHEN: elimina el C/ de Agustín de Betancourt, 4, Chamberí, Madrid
    await servicio.eliminarLugar(token, lugarBetancourt.id);

    // THEN: se elimina de favoritos
    const restantes = await lugaresDe(usuario.id);
    expect(restantes).toHaveLength(1);
    expect(restantes[0].nombre).toBe(teruel.nombre);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI9.1 · Inválido: el sistema no permite eliminar un lugar si está en uso en un cálculo', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, lugares =  [“C/ de Teruel, 15, Playa de Xilxes, Castellón”,
    // “C/ de Agustín de Betancourt, 4, Chamberí, Madrid”]
    // y C/ de Teruel, 15, Playa de Xilxes, Castellón en uso en un proceso activo
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const lugarTeruel = await crearLugar(bd.prisma, usuario.id, teruel);
    await crearLugar(bd.prisma, usuario.id, betancourt);
    await procesos.iniciar(usuario.id);

    // WHEN + THEN: eliminar C/ de Teruel, 15, Playa de Xilxes, Castellón lanza UsingPlaceException...
    await expect(servicio.eliminarLugar(token, lugarTeruel.id)).rejects.toThrow(
      UsingPlaceException,
    );

    // ...y sigue teniendo los dos lugares
    expect(await lugaresDe(usuario.id)).toHaveLength(2);
  });

  it('EI9.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: ana@gmail.com tiene “C/ de Teruel, 15, Playa de Xilxes, Castellón”  pero no tiene la sesión iniciada
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const lugarTeruel = await crearLugar(bd.prisma, usuario.id, teruel);

    // WHEN + THEN: eliminarlo con un token que no es de ninguna sesión lanza la excepción...
    await expect(
      servicio.eliminarLugar('token-sin-sesion', lugarTeruel.id),
    ).rejects.toThrow(NotLoggedInUserException);

    // ...y el lugar sigue ahí
    expect(await lugaresDe(usuario.id)).toHaveLength(1);
  });

  it('EI9.3 · no permite eliminar un lugar usado en una ruta guardada', async () => {
    // GIVEN: Ana tiene Casa y Trabajo, unidos por una ruta guardada.
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const casa = await crearLugar(bd.prisma, usuario.id, {
      ...teruel,
      alias: 'Casa',
    });
    const trabajo = await crearLugar(bd.prisma, usuario.id, {
      ...betancourt,
      alias: 'Trabajo',
    });
    const ruta = await crearRutaGuardada(bd.prisma, usuario.id, {
      idOrigen: casa.id,
      idDestino: trabajo.id,
      tipo: 'RAPIDA',
      modo: 'A_PIE',
      trayecto: { type: 'LineString', coordinates: [] },
    });

    // WHEN: intenta eliminar Casa.
    await expect(servicio.eliminarLugar(token, casa.id)).rejects.toThrow(
      PlaceInSavedRouteException,
    );

    // THEN: Casa, Trabajo y la ruta guardada permanecen en la base de datos.
    expect(await lugaresDe(usuario.id)).toHaveLength(2);
    await expect(
      bd.prisma.ruta.findUnique({ where: { id: ruta.id } }),
    ).resolves.not.toBeNull();
  });
});
