// Prueba de aceptación de la HU15 · Obtener una ruta entre dos lugares de interés
// Usa openrouteservice de verdad: necesita ORS_API_KEY y ORS_BASE_URL en el .env

// ###### BLOQUE 1 ###### Imports
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { OrsCalculadorRutas } from '../../src/rutas/infrastructure/ors-calculador-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { InvalidDestinationException } from '../../src/rutas/domain/excepciones.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

describe('HU15 · Obtener una ruta entre dos lugares de interés', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: RutasService;

  // La HU15 recibe lugares guardados, no topónimos: basta con uno que no encuentra nada
  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    const sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      new MemoriaRegistroProcesos(),
    );
    servicio = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      new OrsCalculadorRutas({
        apiKey: process.env['ORS_API_KEY'] ?? '',
        baseUrl: process.env['ORS_BASE_URL'] ?? 'https://api.openrouteservice.org',
      }),
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      geocodificadorQueNoSeUsa,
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
  it('EV15.1 · calcula la ruta en coche entre Casa y Trabajo', async () => {
    // GIVEN: Ana con sesión y sus lugares Casa y Trabajo
    const { token, lugarCasa, lugarTrabajo } = await anaConSusLugares();

    // WHEN: pide la ruta en coche de Casa a Trabajo
    const ruta = await servicio.calcularRuta(token, {
      origen: { tipo: 'lugar', idLugar: lugarCasa.id },
      destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
      modo: 'COCHE',
    });

    // THEN: obtiene el trayecto, la distancia y la duración
    expect(ruta.trayecto.type).toBe('LineString');
    expect(ruta.trayecto.coordinates.length).toBeGreaterThan(1);
    expect(ruta.distanciaKm).toBeGreaterThan(0);
    expect(ruta.distanciaKm).toBeLessThan(10);      // Están a unos 1-3 km: si sale mucho más, algo va mal
    expect(ruta.duracionMinutos).toBeGreaterThan(0);
  });

  it('EI15.1 · con un destino que no es un lugar de Ana ("Taza"), InvalidDestinationException', async () => {
    // GIVEN: Ana con sesión y sus lugares, pero "Taza" no es ninguno de ellos
    const { token, lugarCasa } = await anaConSusLugares();
    const taza = randomUUID();

    // WHEN + THEN: pide la ruta de Casa a Taza y se rechaza
    await expect(
      servicio.calcularRuta(token, {
        origen: { tipo: 'lugar', idLugar: lugarCasa.id },
        destino: { tipo: 'lugar', idLugar: taza },
        modo: 'COCHE',
      }),
    ).rejects.toThrow(InvalidDestinationException);
  });

  it('EI15.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: los lugares de Ana existen, pero el token no es de ninguna sesión
    const { lugarCasa, lugarTrabajo } = await anaConSusLugares();

    // WHEN + THEN
    await expect(
      servicio.calcularRuta('token-que-no-existe', {
        origen: { tipo: 'lugar', idLugar: lugarCasa.id },
        destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
        modo: 'COCHE',
      }),
    ).rejects.toThrow(NotLoggedInUserException);
  });
});

