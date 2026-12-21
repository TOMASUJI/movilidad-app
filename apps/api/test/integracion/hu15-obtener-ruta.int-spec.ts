// Prueba de integración de la HU15 · Obtener una ruta entre dos lugares de interés
// Mismos escenarios que la de aceptación, pero con openrouteservice sustituido por un calculador falso

// ###### BLOQUE 1 ###### Imports
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import type { RutaCalculada } from '../../src/rutas/domain/ruta.js';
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

describe('HU15 · Obtener una ruta entre dos lugares de interés (integración)', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: RutasService;

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

  // Lo que responderá el calculador falso: una ruta fija, siempre la misma
  const rutaFalsa: RutaCalculada = {
    distanciaKm: 2.3,
    duracionMinutos: 9,
    trayecto: {
      type: 'LineString',
      coordinates: [
        [-3.7037, 40.4469],
        [-3.6919, 40.4466],
      ],
    },
  };

  // Sustituye a openrouteservice: apunta con qué lo llaman y devuelve la ruta fija

  const calculadorFalso = {
    calcular: vi.fn<CalculadorRutas['calcular']>(),
    calcularAlternativas: vi.fn<CalculadorRutas['calcularAlternativas']>(),   // La HU15 no la usa
  };

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    calculadorFalso.calcular.mockReset();
    calculadorFalso.calcular.mockResolvedValue(rutaFalsa);

    const sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      new MemoriaRegistroProcesos(),
    );
    servicio = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculadorFalso,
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

    // THEN: devuelve la ruta del calculador, al que ha pedido la ruta entre las coordenadas de Casa y Trabajo
    expect(ruta).toEqual(rutaFalsa);
    expect(calculadorFalso.calcular).toHaveBeenCalledWith(
      { latitud: casa.latitud, longitud: casa.longitud },
      { latitud: trabajo.latitud, longitud: trabajo.longitud },
      'COCHE',
    );
  });

  it('EI15.1 · con un destino que no es un lugar de Ana ("Taza"), InvalidDestinationException', async () => {
    // GIVEN: Ana con sesión y sus lugares, pero "Taza" no es ninguno de ellos
    const { token, lugarCasa } = await anaConSusLugares();
    const taza = randomUUID();

    // WHEN + THEN: se rechaza sin llegar a llamar al calculador
    await expect(
      servicio.calcularRuta(token, {
        origen: { tipo: 'lugar', idLugar: lugarCasa.id },
        destino: { tipo: 'lugar', idLugar: taza },
        modo: 'COCHE',
      }),
    ).rejects.toThrow(InvalidDestinationException);
    expect(calculadorFalso.calcular).not.toHaveBeenCalled();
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
    expect(calculadorFalso.calcular).not.toHaveBeenCalled();
  });
});
