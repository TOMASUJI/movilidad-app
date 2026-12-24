// Prueba de aceptación de la HU18 · Ruta más rápida entre dos puntos
// Usa openrouteservice de verdad: necesita ORS_API_KEY y ORS_BASE_URL en el .env

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { OrsCalculadorRutas } from '../../src/rutas/infrastructure/ors-calculador-rutas.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { APIConnectionException } from '../../src/rutas/domain/excepciones.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

describe('HU18 · Ruta más rápida entre dos puntos', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let sesion: SesionService;

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

  // Openrouteservice de verdad, con la clave del .env
  const ors = new OrsCalculadorRutas({
    apiKey: process.env['ORS_API_KEY'] ?? '',
    baseUrl: process.env['ORS_BASE_URL'] ?? 'https://api.openrouteservice.org',
  });

  // El mismo adaptador real, pero apuntando a una dirección donde no hay nada: "sin conexión con la API"
  const orsSinConexion = new OrsCalculadorRutas({
    apiKey: process.env['ORS_API_KEY'] ?? '',
    baseUrl: 'http://127.0.0.1:1',
  });

  // Crea el servicio con el calculador que necesite cada escenario
  function crearServicio(calculador: CalculadorRutas): RutasService {
    return new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculador,
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      geocodificadorQueNoSeUsa,
    );
  }

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      new MemoriaRegistroProcesos(),
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo (los de la issue)
  const casa = { nombre: 'Cuatro Caminos', alias: 'Casa', latitud: 40.4469, longitud: -3.7037 };
  const trabajo = { nombre: 'Nuevos Ministerios', alias: 'Trabajo', latitud: 40.4466, longitud: -3.6919 };

  // GIVEN común: Ana con la sesión iniciada y sus dos lugares guardados
  async function anaConSusLugares() {
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    const lugarCasa = await crearLugar(bd.prisma, ana.id, casa);
    const lugarTrabajo = await crearLugar(bd.prisma, ana.id, trabajo);
    return { token, lugarCasa, lugarTrabajo };
  }

  // ###### BLOQUE 4 ###### Escenarios
  it('EV18.1 · de las rutas posibles entre Casa y Trabajo, devuelve la de menor duración', async () => {
    // GIVEN: Ana con sesión, conexión con la API y sus lugares Casa y Trabajo
    const { token, lugarCasa, lugarTrabajo } = await anaConSusLugares();

    // WHEN: pide la ruta más rápida de Casa a Trabajo
    const ruta = await crearServicio(ors).calcularRutaRapida(token, {
      origen: { tipo: 'lugar', idLugar: lugarCasa.id },
      destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
      modo: 'COCHE',
    });

    // THEN: es la de menor duración de todas las rutas posibles que da openrouteservice
    const posibles = await ors.calcularAlternativas(casa, trabajo, 'COCHE');
    expect(ruta.duracionMinutos).toBe(Math.min(...posibles.map((r) => r.duracionMinutos)));
    expect(ruta.trayecto.coordinates.length).toBeGreaterThan(1);
  });

  it('EI18.1 · sin conexión con la API, APIConnectionException', async () => {
    // GIVEN: Ana con sesión y sus lugares, pero sin conexión con openrouteservice
    const { token, lugarCasa, lugarTrabajo } = await anaConSusLugares();

    // WHEN + THEN
    await expect(
      crearServicio(orsSinConexion).calcularRutaRapida(token, {
        origen: { tipo: 'lugar', idLugar: lugarCasa.id },
        destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
        modo: 'COCHE',
      }),
    ).rejects.toThrow(APIConnectionException);
  });

  it('EI18.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: los lugares de Ana existen, pero el token no es de ninguna sesión
    const { lugarCasa, lugarTrabajo } = await anaConSusLugares();

    // WHEN + THEN
    await expect(
      crearServicio(ors).calcularRutaRapida('token-que-no-existe', {
        origen: { tipo: 'lugar', idLugar: lugarCasa.id },
        destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
        modo: 'COCHE',
      }),
    ).rejects.toThrow(NotLoggedInUserException);
  });
});
