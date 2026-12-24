// Prueba de aceptación de la HU21 · Ruta más ecológica entre dos puntos
// Usa openrouteservice de verdad: necesita ORS_API_KEY y ORS_BASE_URL en el .env

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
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

describe('HU21 · Ruta más ecológica entre dos puntos', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let sesion: SesionService;

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

  const ors = new OrsCalculadorRutas({
    apiKey: process.env['ORS_API_KEY'] ?? '',
    baseUrl: process.env['ORS_BASE_URL'] ?? 'https://api.openrouteservice.org',
  });

  const orsSinConexion = new OrsCalculadorRutas({
    apiKey: process.env['ORS_API_KEY'] ?? '',
    baseUrl: 'http://127.0.0.1:1',
  });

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
  const CONSUMO_YARIS = 6.0;             // L/100 km
  const KG_CO2_POR_LITRO_GASOLINA = 2.31;

  async function anaConSusLugaresYSuCoche() {
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    const lugarCasa = await crearLugar(bd.prisma, ana.id, casa);
    const lugarTrabajo = await crearLugar(bd.prisma, ana.id, trabajo);
    const yaris = await crearVehiculo(bd.prisma, ana.id, {
      matricula: '1234ABC',
      marca: 'Toyota',
      modelo: 'Yaris',
      motor: '1.5',
      tipoMotor: 'GASOLINA',
      consumo: CONSUMO_YARIS,
    });
    return { token, lugarCasa, lugarTrabajo, yaris };
  }

    // ###### BLOQUE 4 ###### Escenarios
  it('EV21.1 · en coche, de las rutas posibles entre Casa y Trabajo, devuelve la de menor impacto', async () => {
    // GIVEN: Ana con sesión, conexión con la API, sus lugares y su Yaris
    const { token, lugarCasa, lugarTrabajo, yaris } = await anaConSusLugaresYSuCoche();

    // WHEN: pide la ruta más ecológica en coche
    const ruta = await crearServicio(ors).calcularRutaEcologica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: lugarCasa.id },
        destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    // THEN: con el mismo coche, menos emisiones = menos km, así que es la más corta de las posibles
    const posibles = await ors.calcularAlternativas(casa, trabajo, 'COCHE');
    const menorDistancia = Math.min(...posibles.map((r) => r.distanciaKm));
    expect(ruta.distanciaKm).toBe(menorDistancia);
    expect(ruta.emisionesKgCO2).toBeCloseTo((menorDistancia * CONSUMO_YARIS / 100) * KG_CO2_POR_LITRO_GASOLINA, 2);
    expect(ruta.unidadEmisiones).toBe('kg CO2');
  });

  it('EI21.1 · sin conexión con la API, APIConnectionException', async () => {
    // GIVEN: Ana con sesión, sus lugares y su coche, pero sin conexión con openrouteservice
    const { token, lugarCasa, lugarTrabajo, yaris } = await anaConSusLugaresYSuCoche();

    // WHEN + THEN
    await expect(
      crearServicio(orsSinConexion).calcularRutaEcologica(
        token,
        {
          origen: { tipo: 'lugar', idLugar: lugarCasa.id },
          destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
          modo: 'COCHE',
        },
        yaris.id,
      ),
    ).rejects.toThrow(APIConnectionException);
  });

  it('EI21.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: los lugares y el coche de Ana existen, pero el token no es de ninguna sesión
    const { lugarCasa, lugarTrabajo, yaris } = await anaConSusLugaresYSuCoche();

    // WHEN + THEN
    await expect(
      crearServicio(ors).calcularRutaEcologica(
        'token-que-no-existe',
        {
          origen: { tipo: 'lugar', idLugar: lugarCasa.id },
          destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
          modo: 'COCHE',
        },
        yaris.id,
      ),
    ).rejects.toThrow(NotLoggedInUserException);
  });
});
