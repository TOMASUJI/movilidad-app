// Prueba de aceptación de la HU20 · Ruta más económica entre dos puntos
// Usa openrouteservice y el Ministerio de verdad: necesita ORS_API_KEY y ORS_BASE_URL en el .env

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { OrsCalculadorRutas } from '../../src/rutas/infrastructure/ors-calculador-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { NoVehicleSelectedException } from '../../src/rutas/domain/excepciones.js';
import { MinisterioPreciosCombustible } from '../../src/precios/infrastructure/ministerio-precios-combustible.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';

describe('HU20 · Ruta más económica entre dos puntos', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: RutasService;

  // GitHub no puede conectarse al Ministerio: las pruebas con su precio real solo se ejecutan en local
  const enCI = process.env['CI'] === 'true';

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

  const ors = new OrsCalculadorRutas({
    apiKey: process.env['ORS_API_KEY'] ?? '',
    baseUrl: process.env['ORS_BASE_URL'] ?? 'https://api.openrouteservice.org',
  });

  const ministerio = new MinisterioPreciosCombustible({
    baseUrl: 'https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/EstacionesTerrestres/',
  });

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
      ors,
      new FabricaEstrategiaCoste(ministerio, preciosElectricidadNoUsados),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      geocodificadorQueNoSeUsa,
    );
  });

  afterAll(() => bd.cerrar());

    // ###### BLOQUE 3 ###### Datos de ejemplo (los de la issue)
  const casa = { nombre: 'Cuatro Caminos', alias: 'Casa', latitud: 40.4469, longitud: -3.7037 };
  const trabajo = { nombre: 'Nuevos Ministerios', alias: 'Trabajo', latitud: 40.4466, longitud: -3.6919 };
  const CONSUMO_YARIS = 6.0; // L/100 km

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
    const deCasaATrabajo = {
      origen: { tipo: 'lugar' as const, idLugar: lugarCasa.id },
      destino: { tipo: 'lugar' as const, idLugar: lugarTrabajo.id },
      modo: 'COCHE' as const,
    };
    return { token, yaris, deCasaATrabajo };
  }

    // ###### BLOQUE 4 ###### Escenarios
  it.skipIf(enCI)('EV20.1 · con el Toyota Yaris, de las rutas posibles devuelve la de menor coste', async () => {
    // GIVEN: Ana con sesión, conexión con la API, sus lugares y el Yaris seleccionado
    const { token, yaris, deCasaATrabajo } = await anaConSusLugaresYSuCoche();

    // WHEN: pide la ruta más económica de Casa a Trabajo
    const ruta = await servicio.calcularRutaEconomica(token, deCasaATrabajo, yaris.id);

    // THEN: con el mismo coche y el mismo precio por litro, la más barata es la más corta de las posibles
    const posibles = await ors.calcularAlternativas(casa, trabajo, 'COCHE');
    const menorDistancia = Math.min(...posibles.map((r) => r.distanciaKm));
    const { eurosPorLitro } = await ministerio.precioMedio('gasolina95');

    expect(ruta.distanciaKm).toBe(menorDistancia);
    expect(ruta.tipoCoste).toBe('COMBUSTIBLE');
    expect(ruta.costeEnergia).toBeCloseTo((menorDistancia / 100) * CONSUMO_YARIS * eurosPorLitro, 2);
  });

  it('EI20.1 · sin ningún vehículo seleccionado, NoVehicleSelectedException', async () => {
    // GIVEN: Ana con sesión, sus lugares y su Yaris registrado, pero no lo selecciona
    const { token, deCasaATrabajo } = await anaConSusLugaresYSuCoche();

    // WHEN + THEN
    await expect(servicio.calcularRutaEconomica(token, deCasaATrabajo)).rejects.toThrow(
      NoVehicleSelectedException,
    );
  });

  it('EI20.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: los lugares y el coche de Ana existen, pero el token no es de ninguna sesión
    const { yaris, deCasaATrabajo } = await anaConSusLugaresYSuCoche();

    // WHEN + THEN
    await expect(
      servicio.calcularRutaEconomica('token-que-no-existe', deCasaATrabajo, yaris.id),
    ).rejects.toThrow(NotLoggedInUserException);
  });
});
