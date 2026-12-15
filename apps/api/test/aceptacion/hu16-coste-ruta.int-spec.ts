// Pruebas de aceptacion de la HU16: calcular el coste de una ruta en coche.

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { calculadorRutasFalso, crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { MinisterioPreciosCombustible } from '../../src/precios/infrastructure/ministerio-precios-combustible.js';
import { ReePreciosElectricidad } from '../../src/precios/infrastructure/ree-precios-electricidad.js';
import type { Coste } from '../../src/rutas/domain/coste.js';
import type { RutaCalculada } from '../../src/rutas/domain/ruta.js';
import { NoVehicleSelectedException } from '../../src/rutas/domain/excepciones.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import type { Vehiculo } from '../../src/vehiculos/domain/vehiculo.js';
import type { DatosVehiculo } from '../../src/vehiculos/domain/vehiculo.js';
import { LugarRepository } from '../../src/lugares/application/ports/lugar.repository.js';
import { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';

// ###### BLOQUE 2 ###### Preparación
describe('HU16 · Coste en euros', () => {
  let bd: BaseDatosPruebas;
  let servicio: RutasService;
  let lugar: LugarRepository;
  let geocodificador: Geocodificador;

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
    lugar = new PrismaLugarRepository(bd.prisma);
    const geocodificador: Geocodificador = {
      async buscar(toponimo: string) {
        return {
          nombre: toponimo,
          latitud: 40.414721,
          longitud: -3.683593,
        };
      },
    };

    servicio = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculadorDePrueba,
      new FabricaEstrategiaCoste(
        new MinisterioPreciosCombustible({
          baseUrl: 'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes',
        }),
        new ReePreciosElectricidad({ baseUrl: 'https://apidatos.ree.es' }),
      ),
      new PrismaVehiculoRepository(bd.prisma), lugar, geocodificador
    );
  });

  afterAll(() => bd.cerrar());


  // ###### BLOQUE 3 ###### Datos de ejemplo y ayudas
  const yaris: DatosVehiculo = {
    matricula: '1234DWR',
    marca: 'Toyota',
    modelo: 'Yaris',
    motor: '1,5 L híbrido',
    tipoMotor: 'HIBRIDO',
    consumo: 6,
  };

  const polo: DatosVehiculo = {
    matricula: '5678TYP',
    marca: 'Volkswagen',
    modelo: 'Polo',
    motor: '1,0 L gasolina',
    tipoMotor: 'GASOLINA',
    consumo: 5.2,
  };

  const tesla: DatosVehiculo = {
    matricula: '9999ZZZ',
    marca: 'Tesla',
    modelo: 'Model 3',
    motor: 'Eléctrico',
    tipoMotor: 'ELECTRICO',
    consumo: 15,
  };

  const coordenadasOrigen = { latitud: 40.451422, longitud: -3.700947 };
  const coordenadasDestino = { latitud: 40.44433, longitud: -3.69326 };

  const rutaCalculadaDePrueba = (distanciaKm = 100): RutaCalculada => {
    const calculada = calculadorRutasFalso(distanciaKm);
    return {
      ...calculada,
      trayecto: {
        type: 'LineString',
        coordinates: [
          [coordenadasOrigen.longitud, coordenadasOrigen.latitud],
          [coordenadasDestino.longitud, coordenadasDestino.latitud],
        ],
      },
    };
  };

  const calculadorDePrueba: CalculadorRutas = {
    async calcular() {
      throw new Error('HU16 recibe la ruta ya calculada');
    },
  };


  const crearUsuarioConSesion = async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    return { usuario, token };
  };

  const comprobarCosteCombustible = (
    coste: Coste,
    ruta: RutaCalculada,
    vehiculo: Vehiculo,
  ) => {
    expect(coste).toMatchObject({ tipo: 'COMBUSTIBLE', unidad: 'EUR' });
    const precioPorLitro = coste.precioPorLitro;
    if (precioPorLitro === undefined) {
      throw new Error('El coste de combustible debe incluir el precio por litro.');
    }

    expect(precioPorLitro).toBeGreaterThan(0);
    const esperado = (ruta.distanciaKm / 100) * vehiculo.consumo * precioPorLitro;
    expect(coste.valor).toBeCloseTo(esperado, 2);
  };

    // ###### BLOQUE 4 ###### Escenarios válidos

  it('EV16.1 · calcula el coste de combustible para un Toyota Yaris híbrido', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, seleccionado el origen y el destino
    // [“Casa-Cuatro Caminos”, “Trabajo-Nuevos Ministerios”] y vehículo registrado y seleccionado [“Toyota Yaris”]
    const { usuario, token } = await crearUsuarioConSesion();
    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, yaris);
    const ruta = rutaCalculadaDePrueba(100);

    // WHEN: el usuario quiere que se calcule la ruta y el coste del combustible
    const coste = await servicio.calcularCoste(token, ruta, vehiculo.id);

    // THEN: el sistema muestra el tiempo, la ruta y
    // el coste de combustible de mi vehículo en la realización de la ruta.
    comprobarCosteCombustible(coste, ruta, vehiculo);
  });

  it('EV16.2 · calcula el coste de electricidad para un vehículo eléctrico', async () => {
    // GIVEN: ana@gmail.com con sesión, ruta de 100 km calculada y el Tesla Model 3 (15 kWh/100 km) seleccionado
    const { usuario, token } = await crearUsuarioConSesion();
    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, tesla);
    const ruta = rutaCalculadaDePrueba(100);

    // WHEN: el usuario quiere que se calcule el coste del trayecto
    const coste = await servicio.calcularCoste(token, ruta, vehiculo.id);

    // THEN: el coste se calcula con el precio de la electricidad en €/kWh
    expect(coste).toMatchObject({ tipo: 'ELECTRICIDAD', unidad: 'EUR' });
    const precioKwh = coste.precioKwh;
    if (precioKwh === undefined) {
      throw new Error('El coste eléctrico debe incluir el precio por kWh.');
    }

    expect(precioKwh).toBeGreaterThan(0);
    const esperado = (ruta.distanciaKm / 100) * vehiculo.consumo * precioKwh;
    expect(coste.valor).toBeCloseTo(esperado, 2);
  });

  it('EV16.3 · calcula el coste de un híbrido con la fórmula de combustible', async () => {
    // GIVEN: ana@gmail.com con sesión, ruta de 100 km calculada y el Yaris híbrido seleccionado
    const { usuario, token } = await crearUsuarioConSesion();
    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, yaris);
    const ruta = rutaCalculadaDePrueba(100);

    // WHEN: el usuario quiere que se calcule el coste del trayecto
    const coste = await servicio.calcularCoste(token, ruta, vehiculo.id);

    // THEN: el híbrido usa la fórmula del combustible (L/100 km), no la de la electricidad
    comprobarCosteCombustible(coste, ruta, vehiculo);
  });

  it('EV16.4 · el coste cambia al seleccionar otro vehículo para la misma ruta', async () => {
    // GIVEN: ana@gmail.com con sesión, ruta de 100 km calculada y dos vehículos registrados:
    // el Yaris (6,0 L/100 km) y el Polo (5,2 L/100 km)
    const { usuario, token } = await crearUsuarioConSesion();
    const vehiculoYaris = await crearVehiculo(bd.prisma, usuario.id, yaris);
    const vehiculoPolo = await crearVehiculo(bd.prisma, usuario.id, polo);
    const ruta = rutaCalculadaDePrueba(100);

    // WHEN: calcula el coste con el Yaris y luego lo recalcula con el Polo
    const costeYaris = await servicio.calcularCoste(token, ruta, vehiculoYaris.id);
    const costePolo = await servicio.calcularCoste(token, ruta, vehiculoPolo.id);

    // THEN: cada coste sigue su fórmula y el del Polo es menor porque consume menos
    comprobarCosteCombustible(costeYaris, ruta, vehiculoYaris);
    comprobarCosteCombustible(costePolo, ruta, vehiculoPolo);
    expect(costePolo.valor).toBeLessThan(costeYaris.valor);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos

  it('EI16.1 · usuario sin sesión iniciada', async () => {
    // GIVEN: una ruta calculada y un ID de vehículo, pero ningún usuario asociado al token.
    const ruta = rutaCalculadaDePrueba();
    const idVehiculo = '00000000-0000-4000-8000-000000000001';

    // WHEN: el usuario solicita calcular el coste
    // THEN: se rechaza la operación con NotLoggedInUserException
    await expect(servicio.calcularCoste('token-sin-sesion', ruta, idVehiculo))
      .rejects.toThrow(NotLoggedInUserException);
  });

  it('EI16.2 · ningun vehículo seleccionado', async () => {
    // GIVEN: ana@gmail.com con sesión y una ruta calculada, pero sin ningún vehículo seleccionado
    const { token } = await crearUsuarioConSesion();

    // WHEN + THEN: calcular el coste sin vehículo lanza NoVehicleSelectedException
    await expect(servicio.calcularCoste(token, rutaCalculadaDePrueba(), '00000000-0000-4000-8000-000000000001'))
      .rejects.toThrow(NoVehicleSelectedException);
  });

  it.each(['A_PIE', 'BICICLETA'] as const)(
    'EI16.3 · no calcula coste en euros para una ruta %s',
    async (modo) => {
      // GIVEN: usuario con sesión, ruta calculada en un modo distinto de coche y vehículo seleccionado
      const { usuario, token } = await crearUsuarioConSesion();
      const vehiculo = await crearVehiculo(bd.prisma, usuario.id, yaris);
      const ruta = { ...rutaCalculadaDePrueba(), modo };

      // WHEN: el usuario solicita el coste en euros de una ruta a pie o en bicicleta
      // THEN: se rechaza la operación con TransportModeNotCarException
      await expect(servicio.calcularCoste(token, ruta, vehiculo.id))
        .rejects.toMatchObject({ name: 'TransportModeNotCarException' });
    },
  );
});
