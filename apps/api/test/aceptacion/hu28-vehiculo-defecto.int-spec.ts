// Prueba de aceptación de la HU28 · Vehículo por defecto
// Usa openrouteservice de verdad (EV28.1): necesita ORS_API_KEY y ORS_BASE_URL en el .env

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import { PreferenciasService } from '../../src/preferencias/application/preferencias.service.js';
import { VehiculosService } from '../../src/vehiculos/application/vehiculos.service.js';
import { VehicleNotRegisteredException } from '../../src/vehiculos/domain/excepciones.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { OrsCalculadorRutas } from '../../src/rutas/infrastructure/ors-calculador-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';


describe('HU28 · Vehículo por defecto', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let preferencias: PreferenciasService;
  let vehiculos: VehiculosService;
  let rutas: RutasService;

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

  const ors = new OrsCalculadorRutas({
    apiKey: process.env['ORS_API_KEY'] ?? '',
    baseUrl: process.env['ORS_BASE_URL'] ?? 'https://api.openrouteservice.org',
  });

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
    const repositorioVehiculos = new PrismaVehiculoRepository(bd.prisma);
    preferencias = new PreferenciasService(sesion, new PrismaUsuarioRepository(bd.prisma), repositorioVehiculos);
    vehiculos = new VehiculosService(repositorioVehiculos, sesion, procesos);
    rutas = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      ors,
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      repositorioVehiculos,
      new PrismaLugarRepository(bd.prisma),
      geocodificadorQueNoSeUsa,
    );
  });

  afterAll(() => bd.cerrar());


    // ###### BLOQUE 3 ###### Datos de ejemplo (los de la issue)
  const yaris = { matricula: '1234QWR', marca: 'Toyota', modelo: 'Yaris', motor: '1,5 L híbrido', tipoMotor: 'HIBRIDO' as const, consumo: 6.0 };
  const polo = { matricula: '5678TYP', marca: 'Volkswagen', modelo: 'Polo', motor: '1,0 L gasolina', tipoMotor: 'GASOLINA' as const, consumo: 5.2 };
  const golf = { matricula: '9012BCD', marca: 'Volkswagen', modelo: 'Golf', motor: '1,5 L gasolina', tipoMotor: 'GASOLINA' as const, consumo: 5.8 };
  const casa = { nombre: 'Cuatro Caminos', alias: 'Casa', latitud: 40.4469, longitud: -3.7037 };
  const trabajo = { nombre: 'Nuevos Ministerios', alias: 'Trabajo', latitud: 40.4466, longitud: -3.6919 };
  const KG_CO2_POR_LITRO = 2.31; // Gasolina e híbrido

  async function anaConSesion() {
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    return { ana, token };
  }

  const preferenciaGuardada = async (idUsuario: string) =>
    (await bd.prisma.usuario.findUnique({ where: { id: idUsuario } }))?.idVehiculoDefecto;

    // ###### BLOQUE 4 ###### Escenarios
  it('EV28.1 · guarda el Toyota Yaris como vehículo por defecto y lo usa al calcular nuevas rutas', async () => {
    // GIVEN: Ana con sesión, el Yaris registrado y sus lugares Casa y Trabajo
    const { ana, token } = await anaConSesion();
    const vehiculoYaris = await crearVehiculo(bd.prisma, ana.id, yaris);
    const lugarCasa = await crearLugar(bd.prisma, ana.id, casa);
    const lugarTrabajo = await crearLugar(bd.prisma, ana.id, trabajo);

    // WHEN: selecciona el Yaris como vehículo por defecto
    await preferencias.establecerVehiculoPorDefecto(token, vehiculoYaris.id);

    // THEN: queda guardado como vehículo por defecto
    expect(await preferenciaGuardada(ana.id)).toBe(vehiculoYaris.id);

    // THEN: al calcular una ruta nueva sin elegir vehículo, se usa el Yaris (las emisiones salen con su consumo)
    const ruta = await rutas.calcularRutaEcologica(token, {
      origen: { tipo: 'lugar', idLugar: lugarCasa.id },
      destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
      modo: 'COCHE',
    });
    expect(ruta.emisionesKgCO2).toBeCloseTo((ruta.distanciaKm * yaris.consumo / 100) * KG_CO2_POR_LITRO, 2);
  });

  it('EI28.1 · un vehículo que el usuario no tiene registrado, VehicleNotRegisteredException', async () => {
    // GIVEN: Ana con sesión no tiene el Golf; es de Manolo
    const { ana, token } = await anaConSesion();
    const manolo = await crearUsuario(bd.prisma, { correo: 'manolo@gmail.com' });
    const golfDeManolo = await crearVehiculo(bd.prisma, manolo.id, golf);

    // WHEN + THEN: intenta ponerlo como vehículo por defecto
    await expect(preferencias.establecerVehiculoPorDefecto(token, golfDeManolo.id)).rejects.toThrow(
      VehicleNotRegisteredException,
    );

    // THEN: no se guarda la preferencia
    expect(await preferenciaGuardada(ana.id)).toBeNull();
  });

  it('EV28.2 · al eliminar el vehículo por defecto, no queda ningún vehículo por defecto', async () => {
    // GIVEN: Ana con el Yaris y el Polo, y el Yaris como vehículo por defecto
    const { ana, token } = await anaConSesion();
    const vehiculoYaris = await crearVehiculo(bd.prisma, ana.id, yaris);
    await crearVehiculo(bd.prisma, ana.id, polo);
    await preferencias.establecerVehiculoPorDefecto(token, vehiculoYaris.id);

    // WHEN: elimina el Yaris
    await vehiculos.eliminarVehiculo(token, vehiculoYaris.id);

    // THEN: el Yaris ya no existe y no queda ningún vehículo por defecto
    expect(await bd.prisma.vehiculo.findUnique({ where: { id: vehiculoYaris.id } })).toBeNull();
    expect(await preferenciaGuardada(ana.id)).toBeNull();
  });

  it('EI28.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: Ana tiene el Yaris, pero el token no es de ninguna sesión
    const { ana } = await anaConSesion();
    const vehiculoYaris = await crearVehiculo(bd.prisma, ana.id, yaris);

    // WHEN + THEN
    await expect(preferencias.establecerVehiculoPorDefecto('token-que-no-existe', vehiculoYaris.id)).rejects.toThrow(
      NotLoggedInUserException,
    );

    // THEN: no se guarda la preferencia
    expect(await preferenciaGuardada(ana.id)).toBeNull();
  });
});
