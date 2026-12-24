// Prueba de aceptación de la HU07 · Alta de lugar de interés por topónimo
// Usa el geocodificador de openrouteservice de verdad: necesita ORS_API_KEY y ORS_GEOCODE_URL en el .env

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { LugaresService } from '../../src/lugares/application/lugares.service.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import { OrsGeocodificador } from '../../src/lugares/infrastructure/ors-geocodificador.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { InvalidToponymException } from '../../src/lugares/domain/excepciones.js';
import type { DatosLugar } from '../../src/lugares/domain/lugar.js';

describe('HU07 · Alta de lugar de interés por topónimo', () => {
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
    servicio = new LugaresService(
      new PrismaLugarRepository(bd.prisma),
      sesion,
      new OrsGeocodificador({
        apiKey: process.env['ORS_API_KEY'] ?? '',
        baseUrl: process.env['ORS_GEOCODE_URL'] ?? 'https://api.heigit.org/pelias/v1',
      }),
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

  // Los lugares del usuario guardados en la base de datos (para los THEN)
  const lugaresDe = (idUsuario: string) => bd.prisma.lugar.findMany({ where: { idUsuario } });

  // ###### BLOQUE 4 ###### Escenario válido
  it('EV7.1 · un usuario con sesión da de alta "Calle de Alcalá 1, Madrid"', async () => {
    // GIVEN: Ana con sesión y sus dos lugares
    const { usuario, token } = await anaConLugaresIniciales();

    // WHEN: da de alta el topónimo
    const nuevo = await servicio.darAltaPorToponimo(token, 'Calle de Alcalá 1, Madrid');

    // THEN: tiene un tercer lugar, en la Calle de Alcalá de Madrid
    expect(await lugaresDe(usuario.id)).toHaveLength(3);
    expect(nuevo.nombre).toContain('Calle de Alcalá 1');
    expect(nuevo.latitud).toBeCloseTo(40.4172, 2);
    expect(nuevo.longitud).toBeCloseTo(-3.7022, 2);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI7.1 · Inválido: topónimo inexistente ("Qwzxkvbnmpl") lanza InvalidToponymException', async () => {
    // GIVEN: Ana con sesión y sus dos lugares
    const { usuario, token } = await anaConLugaresIniciales();

    // WHEN + THEN: el geocodificador no lo encuentra
    await expect(servicio.darAltaPorToponimo(token, 'Qwzxkvbnmpl')).rejects.toThrow(
      InvalidToponymException,
    );
    expect(await lugaresDe(usuario.id)).toHaveLength(2);
  });

  it('EI7.5 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: los lugares de Ana existen, pero el token no es de ninguna sesión
    const { usuario } = await anaConLugaresIniciales();

    // WHEN + THEN
    await expect(
      servicio.darAltaPorToponimo('token-sin-sesion', 'Calle de Alcalá 1, Madrid'),
    ).rejects.toThrow(NotLoggedInUserException);
    expect(await lugaresDe(usuario.id)).toHaveLength(2);
  });
});