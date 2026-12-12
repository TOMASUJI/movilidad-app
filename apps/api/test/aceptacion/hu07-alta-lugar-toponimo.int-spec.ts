// Prueba de aceptación de la HU07 · Alta de lugar de interés por topónimo

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { LugaresService } from '../../src/lugares/application/lugares.service.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { InvalidToponymException } from '../../src/lugares/domain/excepciones.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import type { DatosLugar } from '../../src/lugares/domain/lugar.js';

// Doble de pruebas para simular el geocodificador sin depender de la API externa
class GeocodificadorPruebas implements Geocodificador {
  disponible = true;

  private readonly catalogo: Record<string, DatosLugar> = {
    'parque de el retiro, madrid': {
      nombre: 'Parque de El Retiro, Madrid',
      latitud: 40.4153,
      longitud: -3.6844,
    },
    'catedral de burgos': {
      nombre: 'Catedral de Burgos',
      latitud: 42.3408,
      longitud: -3.7045,
    },
    'toledo': {
      nombre: 'Toledo, España',
      latitud: 39.8628,
      longitud: -4.0273,
    },
    'plaza de espana, madrid': {
      nombre: 'Plaza de España, Madrid',
      latitud: 40.4234,
      longitud: -3.7122,
    },
    'c/ de teruel, 15, playa de xilxes, castellon': {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.7661,
      longitud: -0.1683,
    },
  };

  private normalizar(texto: string): string {
    return texto
      .normalize('NFD') // Separa cada letra de su tilde (ó = o + ´)
      .replace(/[\u0300-\u036f]/g, '') // Borra todas las tildes y simbolos como el de la ñ
      .trim()
      .toLowerCase();
  }

  async buscar(toponimo: string): Promise<DatosLugar | null> {
    if (!this.disponible) {
      throw new Error('Servicio de geocodificación no disponible.');
    }
    return this.catalogo[this.normalizar(toponimo)] ?? null;
  }
}

describe('HU07 · Alta de lugar de interés por topónimo', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: LugaresService;
  let geocodificador: GeocodificadorPruebas;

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
    geocodificador = new GeocodificadorPruebas();
    servicio = new LugaresService(
      new PrismaLugarRepository(bd.prisma),
      sesion,
      geocodificador,
      procesos,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo y ayudas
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

  // GIVEN común: ana@gmail.com con la sesión iniciada y sus dos lugares iniciales
  const anaConLugaresIniciales = async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearLugar(bd.prisma, usuario.id, teruel);
    await crearLugar(bd.prisma, usuario.id, betancourt);
    return { usuario, token };
  };

  // Lee de la base de datos los nombres de los lugares del usuario (para los THEN)
  const nombresLugares = async (idUsuario: string) =>
    (await bd.prisma.lugar.findMany({ where: { idUsuario } })).map((l) => l.nombre);

  // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV7.1 · un usuario con sesión da de alta "Parque de El Retiro, Madrid"', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await servicio.darAltaPorToponimo(token, 'Parque de El Retiro, Madrid');

    expect(await nombresLugares(usuario.id)).toEqual([
      teruel.nombre,
      betancourt.nombre,
      'Parque de El Retiro, Madrid',
    ]);
  });

  it('EV7.2 · un usuario con sesión da de alta un topónimo con un único resultado', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await servicio.darAltaPorToponimo(token, 'Catedral de Burgos');

    expect(await nombresLugares(usuario.id)).toContain('Catedral de Burgos');
  });

  it('EV7.3 · un usuario con sesión da de alta un topónimo resolviendo su resultado principal', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await servicio.darAltaPorToponimo(token, 'Toledo');

    expect(await nombresLugares(usuario.id)).toContain('Toledo, España');
  });

  it('EV7.4 · tildes o mayúsculas distintas se normalizan y dan de alta correctamente', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await servicio.darAltaPorToponimo(token, 'plaza de espana, madrid');

    expect(await nombresLugares(usuario.id)).toContain('Plaza de España, Madrid');
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI7.1 · Inválido: topónimo claramente inexistente ("Higo") lanza InvalidToponymException', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await expect(servicio.darAltaPorToponimo(token, 'Higo'))
      .rejects.toThrow(InvalidToponymException);

    expect(await nombresLugares(usuario.id)).toEqual([teruel.nombre, betancourt.nombre]);
  });

  it('EI7.2 · Inválido: topónimo ya dado de alta no se vuelve a registrar', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await expect(servicio.darAltaPorToponimo(token, teruel.nombre))
      .rejects.toThrow(/ya está dado de alta/i);

    expect(await nombresLugares(usuario.id)).toHaveLength(2);
  });

  it('EI7.3 · Inválido: topónimo vacío lanza InvalidToponymException', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await expect(servicio.darAltaPorToponimo(token, '   '))
      .rejects.toThrow(InvalidToponymException);

    expect(await nombresLugares(usuario.id)).toEqual([teruel.nombre, betancourt.nombre]);
  });

  it('EI7.4 · Inválido: geocodificador no disponible impide el alta', async () => {
    const { usuario, token } = await anaConLugaresIniciales();
    geocodificador.disponible = false;

    await expect(servicio.darAltaPorToponimo(token, 'Parque de El Retiro, Madrid'))
      .rejects.toThrow(/geocodificación no disponible/i);

    expect(await nombresLugares(usuario.id)).toEqual([teruel.nombre, betancourt.nombre]);
  });

  it('EI7.6 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    const { usuario } = await anaConLugaresIniciales();

    await expect(servicio.darAltaPorToponimo('token-sin-sesion', 'Parque de El Retiro, Madrid'))
      .rejects.toThrow(NotLoggedInUserException);

    expect(await nombresLugares(usuario.id)).toEqual([teruel.nombre, betancourt.nombre]);
  });
});
