// Prueba de integración de la HU07 · Alta de lugar de interés por topónimo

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
import {
  GeocodingUnavailableException,
  InvalidToponymException,
  PlaceAlreadyAddedException,
} from '../../src/lugares/domain/excepciones.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import type { DatosLugar } from '../../src/lugares/domain/lugar.js';

// Doble de pruebas simple: devuelve datos para los topónimos conocidos y null para el resto
class GeocodificadorPruebas implements Geocodificador {
  disponible = true;

  private readonly conocidos: Record<string, DatosLugar> = {
    'Parque de El Retiro, Madrid': {
      nombre: 'Parque de El Retiro, Madrid',
      latitud: 40.4153,
      longitud: -3.6844,
    },
    'C/ de Teruel, 15, Playa de Xilxes, Castellón': {
      nombre: 'C/ de Teruel, 15, Playa de Xilxes, Castellón',
      latitud: 39.7661,
      longitud: -0.1683,
    },
  };

  async buscar(toponimo: string): Promise<DatosLugar | null> {
    if (!this.disponible) {
      throw new GeocodingUnavailableException();
    }
    return this.conocidos[toponimo] ?? null;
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

  // Comprueba sin depender del orden que solo siguen los dos lugares iniciales
  const comprobarSinCambios = async (idUsuario: string) => {
    const nombres = await nombresLugares(idUsuario);
    expect(nombres).toHaveLength(2);
    expect(nombres).toEqual(expect.arrayContaining([teruel.nombre, betancourt.nombre]));
  };

  // ###### BLOQUE 4 ###### Escenario válido
  it('EV7.1 · un usuario con sesión da de alta "Parque de El Retiro, Madrid"', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await servicio.darAltaPorToponimo(token, 'Parque de El Retiro, Madrid');

    const nombres = await nombresLugares(usuario.id);
    expect(nombres).toHaveLength(3);
    expect(nombres).toEqual(
      expect.arrayContaining([teruel.nombre, betancourt.nombre, 'Parque de El Retiro, Madrid']),
    );
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI7.1 · Inválido: topónimo claramente inexistente ("Higo") lanza InvalidToponymException', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await expect(servicio.darAltaPorToponimo(token, 'Higo'))
      .rejects.toThrow(InvalidToponymException);

    await comprobarSinCambios(usuario.id);
  });

  it('EI7.2 · Inválido: topónimo ya dado de alta lanza PlaceAlreadyAddedException', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await expect(servicio.darAltaPorToponimo(token, teruel.nombre))
      .rejects.toThrow(PlaceAlreadyAddedException);

    await comprobarSinCambios(usuario.id);
  });

  it('EI7.3 · Inválido: topónimo vacío lanza InvalidToponymException', async () => {
    const { usuario, token } = await anaConLugaresIniciales();

    await expect(servicio.darAltaPorToponimo(token, '   '))
      .rejects.toThrow(InvalidToponymException);

    await comprobarSinCambios(usuario.id);
  });

  it('EI7.4 · Inválido: geocodificador no disponible lanza GeocodingUnavailableException', async () => {
    const { usuario, token } = await anaConLugaresIniciales();
    geocodificador.disponible = false;

    await expect(servicio.darAltaPorToponimo(token, 'Parque de El Retiro, Madrid'))
      .rejects.toThrow(GeocodingUnavailableException);

    await comprobarSinCambios(usuario.id);
  });

  it('EI7.5 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    const { usuario } = await anaConLugaresIniciales();

    await expect(servicio.darAltaPorToponimo('token-sin-sesion', 'Parque de El Retiro, Madrid'))
      .rejects.toThrow(NotLoggedInUserException);

    await comprobarSinCambios(usuario.id);
  });
});
