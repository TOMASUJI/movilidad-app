// Prueba de aceptación de la HU16 · Coste en euros


// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import type { DatosVehiculo } from '../../src/vehiculos/domain/vehiculo.js';
import { LugaresService } from '../../src/lugares/application/lugares.service.js';
import { DatosLugar } from '../../src/lugares/domain/lugar.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';

describe('HU14 · Modificar vehículo', ()=> {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let sesion: SesionService;
  let lugares: LugaresService;
  let procesos: MemoriaRegistroProcesos; // Fuera del beforeEach: EI14.5 lo usa para simular un vehículo en uso
  let servicio: RutasService; // Con las APIs reales (aceptación)

  const geocodificadorMock: Geocodificador = {
  async buscar(toponimo) {
    return { nombre: toponimo, latitud: 40.45, longitud: -3.70 };
  },
};

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    procesos = new MemoriaRegistroProcesos();
    sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      procesos,
    );
    lugares = new LugaresService(new PrismaLugarRepository(bd.prisma), sesion, geocodificadorMock, procesos );
    servicio = new RutasService(/* API real de rutas, API real de precios, ... */);

  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo y ayudas
  const yaris: DatosVehiculo = {
    matricula: '1234DWR',
    marca: 'Toyota',
    modelo: 'Toyota Yaris',
    motor: '1,5 L híbrido',
    tipoMotor: 'HIBRIDO',
    consumo: 6.0,
  };
  const polo: DatosVehiculo = {
    matricula: '5678TYP',
    marca: 'Volkswagen',
    modelo: 'Volkswagen Polo',
    motor: '1,0 L gasolina',
    tipoMotor: 'GASOLINA',
    consumo: 5.2,
  };

  const tesla: DatosVehiculo = {
    matricula: '9999ZZZ',
    marca: 'Tesla',
    modelo: 'Tesla Model 3',
    motor: 'Eléctrico',
    tipoMotor: 'ELECTRICO',
    consumo: 15.0, // kWh/100 km
  };

  const casa: DatosLugar = {
    nombre: 'Cuatro Caminos, C. de Teruel, 33',
    // alias: 'Casa',
    latitud: 40.451422,
    longitud: -3.700947,
  }

  const trabajo: DatosLugar = {
    //alias: 'Casa',
    nombre: 'Nuevos Ministerios, Ministerio de Transportes y Movilidad Sostenible',
    latitud: 40.44433028702987,
    longitud: -3.6932596463313945,
  }

  const anaConLugares = async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const lugarOrigen = await crearLugar(bd.prisma, usuario.id, casa);
    const lugarDestino = await crearLugar(bd.prisma, usuario.id, trabajo);
    return { usuario, token, lugarOrigen, lugarDestino };
  };

  // GIVEN común a casi todas: ana@gmail.com con la sesión iniciada y vehículos = ["Toyota Yaris", "Volkswagen Polo"]
  const anaConYarisYPolo = async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehYaris = await crearVehiculo(bd.prisma, usuario.id, yaris);
    await crearVehiculo(bd.prisma, usuario.id, polo);
    return { usuario, token, vehYaris };
  };

  // Lee de la base de datos cómo ha quedado un vehículo (para los THEN)
  const leerVehiculo = (id: string) =>
    bd.prisma.vehiculo.findUniqueOrThrow({ where: { id } });

    // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV16.1 · Toyota Yaris seleccionado', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, seleccionado el origen y el destino
    // [“Casa-Cuatro Caminos”, “Trabajo-Nuevos Ministerios”] y vehículo registrado y seleccionado [“Toyota Yaris”]
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);

    await crearVehiculo(bd.prisma, usuario.id, yaris);

    const lugarOrigen = await crearLugar(bd.prisma, usuario.id, casa);
    const lugarDestino = await crearLugar(bd.prisma, usuario.id, trabajo);

    const vehiculoSeleccionado = await seleccionVehiculo(bd.prisma, usuario.id, yaris);


    // WHEN: el usuario quiere que se calcule la ruta y el coste del combustible
    const ruta = calcularRuta( usuario.id, lugarOrigen.id, lugarDestino.id, vehiculoSeleccionado.matricula , 'Ruta Trabajo', 'Coche', '');

    // THEN: el sistema muestra el tiempo, la ruta y
    // el coste de combustible de mi vehículo en la realización de la ruta.
    expect(ruta.duracionMinutos).toBeGreaterThan(0);
    expect(ruta.duracionMinutos).toBeLessThan(30);          // Casa y trabajo están a pocos km en Madrid

    expect(ruta.distanciaKm).toBeGreaterThan(0);
    expect(ruta.distanciaKm).toBeLessThan(10);

    expect(ruta.trayecto.length).toBeGreaterThan(1);        // al menos origen y destino

    expect(ruta.costeCombustible).toBeGreaterThan(0);
    const esperado = (ruta.distanciaKm / 100) * yaris.consumo * ruta.precioPorLitro;
    expect(ruta.costeCombustible).toBeCloseTo(esperado, 2);

  });

  it('EV16.2 · vehículo eléctrico, coste en electricidad', async () => {
    // GIVEN: ana@gmail.com con sesión, origen y destino, y el Tesla (15 kWh/100 km) seleccionado
    const { usuario, token, lugarOrigen, lugarDestino } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, tesla);

    // WHEN: calcula la ruta y el coste
    const ruta = await servicio.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      matricula: tesla.matricula,
      nombre: 'Ruta Trabajo',
      modo: 'Coche',
    });

    // THEN: el coste se calcula con el precio de la electricidad (€/MWh pasado a €/kWh)
    expect(ruta.costeCombustible).toBeGreaterThan(0);
    const esperado = (ruta.distanciaKm / 100) * tesla.consumo * (ruta.precioMWh / 1000);
    expect(ruta.costeCombustible).toBeCloseTo(esperado, 2);
  });

  it('EV16.3 · vehículo híbrido', async () => {
    // GIVEN: ana@gmail.com con sesión, origen y destino, y el Yaris híbrido seleccionado
    const { usuario, token, lugarOrigen, lugarDestino } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN: calcula la ruta y el coste
    const ruta = await servicio.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      matricula: yaris.matricula,
      nombre: 'Ruta Trabajo',
      modo: 'Coche',
    });

    // THEN: el híbrido usa la fórmula del combustible (L/100 km), no la de la electricidad
    expect(ruta.tipoCoste).toBe('COMBUSTIBLE');
    const esperado = (ruta.distanciaKm / 100) * yaris.consumo * ruta.precioPorLitro;
    expect(ruta.costeCombustible).toBeCloseTo(esperado, 2);
  });

  it('EV16.4 · valores fijos: 100 km × 6,0 L/100 km × 1,50 €/L = 9,00 €', async () => {
    // GIVEN: ana@gmail.com con sesión, origen y destino, el Yaris seleccionado
    // y APIs simuladas: ruta de 100 km y gasolina a 1,50 €/L
    const { usuario, token, lugarOrigen, lugarDestino } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, yaris);
    const servicioFijo = servicioConMocks({ distanciaKm: 100, precioLitro: 1.5 });

    // WHEN: calcula la ruta y el coste
    const ruta = await servicioFijo.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      matricula: yaris.matricula,
      nombre: 'Ruta Trabajo',
      modo: 'Coche',
    });

    // THEN: el coste es exactamente 9,00 €
    expect(ruta.costeCombustible).toBeCloseTo(9.0, 2);
  });

  it('EV16.5 · cambiar de vehículo y recalcular, el coste cambia', async () => {
    // GIVEN: ana@gmail.com con sesión, origen y destino, el Yaris (6,0) y el Polo (5,2),
    // con APIs simuladas (100 km, 1,50 €/L)
    const { usuario, token, lugarOrigen, lugarDestino } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, yaris);
    await crearVehiculo(bd.prisma, usuario.id, polo);
    const servicioFijo = servicioConMocks({ distanciaKm: 100, precioLitro: 1.5 });
    const datosRuta = {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      nombre: 'Ruta Trabajo',
      modo: 'Coche' as const,
    };

    // WHEN: calcula con el Yaris y luego recalcula con el Polo
    const conYaris = await servicioFijo.calcularRuta(token, { ...datosRuta, matricula: yaris.matricula });
    const conPolo = await servicioFijo.calcularRuta(token, { ...datosRuta, matricula: polo.matricula });

    // THEN: el coste cambia (9,00 € frente a 7,80 €)
    expect(conYaris.costeCombustible).toBeCloseTo(9.0, 2);
    expect(conPolo.costeCombustible).toBeCloseTo(7.8, 2);
    expect(conPolo.costeCombustible).not.toBeCloseTo(conYaris.costeCombustible, 2);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI16.1 · sin vehículos registrados', async () => {
    // GIVEN: ana@gmail.com con sesión, origen y destino, y sin vehículos
    const { token, lugarOrigen, lugarDestino } = await anaConLugares();

    // WHEN + THEN: calcular el coste lanza NoVehiclesRegisteredException
    await expect(servicio.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      matricula: yaris.matricula,
      nombre: 'Ruta Trabajo',
      modo: 'Coche',
    })).rejects.toThrow(NoVehiclesRegisteredException);
  });

  it('EI16.2 · vehículos registrados pero ninguno seleccionado', async () => {
    // GIVEN: ana@gmail.com con sesión, origen y destino, y el Yaris registrado sin seleccionar
    const { usuario, token, lugarOrigen, lugarDestino } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN + THEN: calcular sin indicar vehículo lanza VehicleNotSelectedException
    await expect(servicio.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      matricula: undefined,
      nombre: 'Ruta Trabajo',
      modo: 'Coche',
    })).rejects.toThrow(VehicleNotSelectedException);
  });

  it('EI16.3 · método a pie o bicicleta', async () => {
    // GIVEN: ana@gmail.com con sesión, origen y destino, y el Yaris seleccionado
    const { usuario, token, lugarOrigen, lugarDestino } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN + THEN: el modo "A pie" no tiene coste de combustible: lanza TransportModeNotCarException
    await expect(servicio.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      matricula: yaris.matricula,
      nombre: 'Ruta Trabajo',
      modo: 'A pie',
    })).rejects.toThrow(TransportModeNotCarException);
  });

  it('EI16.4 · origen o destino sin seleccionar', async () => {
    // GIVEN: ana@gmail.com con sesión, el Yaris seleccionado y solo el origen elegido
    const { usuario, token, lugarOrigen } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN + THEN: sin destino lanza RouteEndpointsMissingException
    await expect(servicio.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: undefined,
      matricula: yaris.matricula,
      nombre: 'Ruta Trabajo',
      modo: 'Coche',
    })).rejects.toThrow(RouteEndpointsMissingException);
  });

  it('EI16.5 · precio del combustible no disponible', async () => {
    // GIVEN: todo seleccionado, pero la API de precios no devuelve el precio
    const { usuario, token, lugarOrigen, lugarDestino } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, yaris);
    const servicioSinPrecio = servicioConMocks({ precioLitro: null });

    // WHEN + THEN: lanza FuelPriceUnavailableException
    await expect(servicioSinPrecio.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      matricula: yaris.matricula,
      nombre: 'Ruta Trabajo',
      modo: 'Coche',
    })).rejects.toThrow(FuelPriceUnavailableException);
  });

  it('EI16.6 · ruta no calculable por fallo de API', async () => {
    // GIVEN: todo seleccionado, pero la API de rutas falla
    const { usuario, token, lugarOrigen, lugarDestino } = await anaConLugares();
    await crearVehiculo(bd.prisma, usuario.id, yaris);
    const servicioCaido = servicioConMocks({ apiRutasFalla: true });

    // WHEN + THEN: lanza RouteNotCalculableException
    await expect(servicioCaido.calcularRuta(token, {
      idOrigen: lugarOrigen.id,
      idDestino: lugarDestino.id,
      matricula: yaris.matricula,
      nombre: 'Ruta Trabajo',
      modo: 'Coche',
    })).rejects.toThrow(RouteNotCalculableException);
  });
});
