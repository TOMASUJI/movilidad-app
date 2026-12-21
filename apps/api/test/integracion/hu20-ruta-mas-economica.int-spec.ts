// Prueba de integración de la HU20 · Calcular la ruta más económica

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import {
  crearLugar,
  crearSesion,
  crearUsuario,
  crearVehiculo,
  vaciarBaseDatos,
} from '../support/datos-pruebas.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import {
  APIConnectionException,
  InvalidDestinationException,
  NoVehicleSelectedException,
  RouteNotCalculableException,
} from '../../src/rutas/domain/excepciones.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import type { EstrategiaCoste } from '../../src/rutas/application/coste/estrategia-coste.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import type { RutaRepository } from '../../src/rutas/application/ports/ruta.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import type { Coordenadas, DatosLugar } from '../../src/lugares/domain/lugar.js';
import type { Vehiculo } from '../../src/vehiculos/domain/vehiculo.js';
import type { Coste } from '../../src/rutas/domain/coste.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import type {
  DatosRuta,
  LineaRuta,
  ModoTransporte,
  Ruta,
  RutaCalculada,
  RutaCandidata,
  SolicitudCosteRuta,
} from '../../src/rutas/domain/ruta.js';

const trayectoBase: LineaRuta = {
  type: 'LineString',
  coordinates: [
    [-3.7038, 40.4469],
    [-3.6921, 40.4462],
  ],
};

// Doble de pruebas para la API de rutas con alternativas y peajes
class CalculadorRutasPruebas implements CalculadorRutas {
  disponible = true;
  alternativas: RutaCandidata[] = [];

  async calcular(
    _origen: Coordenadas,
    _destino: Coordenadas,
    _modo: ModoTransporte,
  ): Promise<RutaCalculada> {
    if (!this.disponible) {
      throw new APIConnectionException();
    }
    const primera = this.alternativas[0];
    if (!primera) {
      throw new RouteNotCalculableException();
    }
    return primera;
  }

  async calcularAlternativas(
    _origen: Coordenadas,
    _destino: Coordenadas,
    _modo: ModoTransporte,
  ): Promise<RutaCandidata[]> {
    if (!this.disponible) {
      throw new APIConnectionException();
    }
    return this.alternativas;
  }
}

// Doble de pruebas para el cálculo de coste de combustible/electricidad (1,50 €/L y 200 €/MWh)
class EstrategiaCostePruebas implements EstrategiaCoste {
  constructor(private readonly vehiculo?: Vehiculo) {}

  async calcular(datos: SolicitudCosteRuta): Promise<Coste> {
    if (!this.vehiculo) {
      throw new NoVehicleSelectedException();
    }
    if (this.vehiculo.tipoMotor === 'ELECTRICO') {
      const kwh = (datos.distanciaKm * this.vehiculo.consumo) / 100;
      const precioMWh = 200; // 0,20 €/kWh
      return {
        valor: Number((kwh * (precioMWh / 1000)).toFixed(2)),
        unidad: 'EUR',
        tipo: 'ELECTRICIDAD',
        precioKwh: precioMWh / 1000,
      };
    }

    const litros = (datos.distanciaKm * this.vehiculo.consumo) / 100;
    const precioPorLitro = 1.5;
    return {
      valor: Number((litros * precioPorLitro).toFixed(2)),
      unidad: 'EUR',
      tipo: 'COMBUSTIBLE',
      precioPorLitro,
    };
  }
}

class FabricaEstrategiaCostePruebas extends FabricaEstrategiaCoste {
  override crear(_modo: ModoTransporte, vehiculo?: Vehiculo): EstrategiaCoste {
    return new EstrategiaCostePruebas(vehiculo);
  }
}

// Doble mínimo de RutaRepository (HU20 solo calcula, no persiste rutas)
class RutaRepositoryPruebas implements RutaRepository {
  async guardar(_idUsuario: string, _datos: DatosRuta): Promise<Ruta> {
    throw new Error('No usado en HU20');
  }
  async buscarPorId(_idUsuario: string, _id: string): Promise<Ruta | null> {
    return null;
  }
  async listarPorUsuario(_idUsuario: string): Promise<Ruta[]> {
    return [];
  }
  async eliminarRuta(_idUsuario: string, _id: string): Promise<void> {}

  async buscarDuplicada(): Promise<Ruta | null> {
    throw new Error('No usado en HU20');
  }
  async actualizarFavorito(): Promise<void> {
    throw new Error('No usado en HU20');
  }

}

class GeocodificadorPruebas implements Geocodificador {
  async buscar(toponimo: string): Promise<DatosLugar | null> {
    if (toponimo === 'Nuevos Ministerios, Madrid') {
      return { nombre: 'Nuevos Ministerios, Madrid', latitud: 40.4462, longitud: -3.6921 };
    }
    return null;
  }
}

describe('HU20 · Calcular la ruta más económica', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: RutasService;
  let calculadorRutas: CalculadorRutasPruebas;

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
    calculadorRutas = new CalculadorRutasPruebas();
    servicio = new RutasService(
      new RutaRepositoryPruebas(),
      sesion,
      calculadorRutas,
      new FabricaEstrategiaCostePruebas(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      new GeocodificadorPruebas(),
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo y ayudas
  const casaCuatroCaminos: DatosLugar = {
    nombre: 'Casa-Cuatro Caminos',
    latitud: 40.4469,
    longitud: -3.7038,
  };

  const trabajoNuevosMinisterios: DatosLugar = {
    nombre: 'Trabajo-Nuevos Ministerios',
    latitud: 40.4462,
    longitud: -3.6921,
  };

  // GIVEN común: usuario con sesión, lugares guardados y Toyota Yaris (6,0 L/100km -> 0,09 €/km)
  const escenarioBaseConYaris = async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const origen = await crearLugar(bd.prisma, usuario.id, casaCuatroCaminos);
    const destino = await crearLugar(bd.prisma, usuario.id, trabajoNuevosMinisterios);
    const yaris = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '1234ABC',
      marca: 'Toyota',
      modelo: 'Yaris',
      motor: '1.5',
      tipoMotor: 'GASOLINA',
      consumo: 6.0,
    });
    return { usuario, token, origen, destino, yaris };
  };

  // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV20.1 · Válido: ruta de menor coste con consumo y peajes', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    // Ruta A: 50 km (4,50 € combustible) + 2,50 € peaje = 7,00 €
    // Ruta B: 40 km (3,60 € combustible) + 1,40 € peaje = 5,00 €
    calculadorRutas.alternativas = [
      { distanciaKm: 50, duracionMinutos: 40, peajeEur: 2.5, trayecto: trayectoBase },
      { distanciaKm: 40, duracionMinutos: 38, peajeEur: 1.4, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEconomica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    expect(resultado.distanciaKm).toBe(40);
    expect(resultado.costeEnergia).toBeCloseTo(3.6, 2);
    expect(resultado.costePeajes).toBeCloseTo(1.4, 2);
    expect(resultado.costeTotal).toBeCloseTo(5.0, 2);
  });

  it('EV20.2 · Válido: A sin peaje (12 €) y B con peaje (9 €), se elige B', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    // Con Yaris (0,09 €/km): 133,33 km ≈ 12,00 € sin peaje vs 66,67 km ≈ 6,00 € + 3,00 € peaje = 9,00 €
    calculadorRutas.alternativas = [
      { distanciaKm: 133.33, duracionMinutos: 90, peajeEur: 0, trayecto: trayectoBase },
      { distanciaKm: 66.67, duracionMinutos: 55, peajeEur: 3, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEconomica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    expect(resultado.costeTotal).toBeCloseTo(9.0, 1);
    expect(resultado.costePeajes).toBe(3);
  });

  it('EV20.3 · Válido: A con peaje más cara que B sin peaje, se elige B', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    // Ruta A: 50 km (4,50 €) + 8,00 € peaje = 12,50 €
    // Ruta B: 80 km (7,20 €) + 0,00 € peaje = 7,20 €
    calculadorRutas.alternativas = [
      { distanciaKm: 50, duracionMinutos: 35, peajeEur: 8, trayecto: trayectoBase },
      { distanciaKm: 80, duracionMinutos: 60, peajeEur: 0, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEconomica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    expect(resultado.distanciaKm).toBe(80);
    expect(resultado.costePeajes).toBe(0);
    expect(resultado.costeTotal).toBeCloseTo(7.2, 2);
  });

  it('EV20.4 · Válido: ruta corta con peaje frente a larga sin peaje, gana el menor coste total', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    // Corta con peaje: 20 km (1,80 €) + 2,20 € peaje = 4,00 €
    // Larga sin peaje: 90 km (8,10 €) + 0,00 € peaje = 8,10 €
    calculadorRutas.alternativas = [
      { distanciaKm: 20, duracionMinutos: 18, peajeEur: 2.2, trayecto: trayectoBase },
      { distanciaKm: 90, duracionMinutos: 70, peajeEur: 0, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEconomica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    expect(resultado.distanciaKm).toBe(20);
    expect(resultado.costeTotal).toBeCloseTo(4.0, 2);
  });

  it('EV20.5 · Válido: vehículo eléctrico, coste con electricidad', async () => {
    const { usuario, token, origen, destino } = await escenarioBaseConYaris();
    // Eléctrico: 15 kWh/100km a 200 €/MWh (0,20 €/kWh) -> 0,03 €/km
    const electrico = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '5678ELC',
      marca: 'Renault',
      modelo: 'Zoe',
      motor: 'R135',
      tipoMotor: 'ELECTRICO',
      consumo: 15.0,
    });
    // Ruta A: 100 km (3,00 € electricidad) + 2,00 € peaje = 5,00 €
    // Ruta B: 120 km (3,60 € electricidad) + 0,00 € peaje = 3,60 €
    calculadorRutas.alternativas = [
      { distanciaKm: 100, duracionMinutos: 65, peajeEur: 2, trayecto: trayectoBase },
      { distanciaKm: 120, duracionMinutos: 80, peajeEur: 0, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEconomica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      electrico.id,
    );

    expect(resultado.tipoCoste).toBe('ELECTRICIDAD');
    expect(resultado.distanciaKm).toBe(120);
    expect(resultado.costeTotal).toBeCloseTo(3.6, 2);
  });

  it('EV20.6 · Válido: empate en coste, se aplica el desempate definido (menor duración)', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    // Ambas cuestan 4,50 € (50 km sin peaje), pero la segunda tarda 30 min frente a 45 min
    calculadorRutas.alternativas = [
      { distanciaKm: 50, duracionMinutos: 45, peajeEur: 0, trayecto: trayectoBase },
      { distanciaKm: 50, duracionMinutos: 30, peajeEur: 0, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEconomica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    expect(resultado.costeTotal).toBeCloseTo(4.5, 2);
    expect(resultado.duracionMinutos).toBe(30);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI20.1 · Inválido: sin vehículo seleccionado lanza NoVehicleSelectedException', async () => {
    const { token, origen, destino } = await escenarioBaseConYaris();

    await expect(
      servicio.calcularRutaEconomica(
        token,
        {
          origen: { tipo: 'lugar', idLugar: origen.id },
          destino: { tipo: 'lugar', idLugar: destino.id },
          modo: 'COCHE',
        },
        undefined,
      ),
    ).rejects.toThrow(NoVehicleSelectedException);
  });

  it('EI20.2 · Inválido: sin vehículos registrados lanza NoVehicleSelectedException', async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'sinvehiculos@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const origen = await crearLugar(bd.prisma, usuario.id, casaCuatroCaminos);
    const destino = await crearLugar(bd.prisma, usuario.id, trabajoNuevosMinisterios);

    await expect(
      servicio.calcularRutaEconomica(token, {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      }),
    ).rejects.toThrow(NoVehicleSelectedException);
  });

  it('EI20.3 · Inválido: API no disponible lanza APIConnectionException', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    calculadorRutas.disponible = false;

    await expect(
      servicio.calcularRutaEconomica(
        token,
        {
          origen: { tipo: 'lugar', idLugar: origen.id },
          destino: { tipo: 'lugar', idLugar: destino.id },
          modo: 'COCHE',
        },
        yaris.id,
      ),
    ).rejects.toThrow(APIConnectionException);
  });

  it('EI20.4 · Inválido: origen o destino inválidos lanza InvalidDestinationException', async () => {
    const { token, origen, yaris } = await escenarioBaseConYaris();

    await expect(
      servicio.calcularRutaEconomica(
        token,
        {
          origen: { tipo: 'lugar', idLugar: origen.id },
          destino: { tipo: 'lugar', idLugar: 'lugar-inexistente' },
          modo: 'COCHE',
        },
        yaris.id,
      ),
    ).rejects.toThrow(InvalidDestinationException);
  });

  it('EI20.5 · Inválido: método a pie o bicicleta no aplica coste en combustible', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();

    await expect(
      servicio.calcularRutaEconomica(
        token,
        {
          origen: { tipo: 'lugar', idLugar: origen.id },
          destino: { tipo: 'lugar', idLugar: destino.id },
          modo: 'A_PIE',
        },
        yaris.id,
      ),
    ).rejects.toThrow(RouteNotCalculableException);

    await expect(
      servicio.calcularRutaEconomica(
        token,
        {
          origen: { tipo: 'lugar', idLugar: origen.id },
          destino: { tipo: 'lugar', idLugar: destino.id },
          modo: 'BICICLETA',
        },
        yaris.id,
      ),
    ).rejects.toThrow(RouteNotCalculableException);
  });

  it('EI20.6 · Inválido: sin ruta posible lanza RouteNotCalculableException', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    calculadorRutas.alternativas = [];

    await expect(
      servicio.calcularRutaEconomica(
        token,
        {
          origen: { tipo: 'lugar', idLugar: origen.id },
          destino: { tipo: 'lugar', idLugar: destino.id },
          modo: 'COCHE',
        },
        yaris.id,
      ),
    ).rejects.toThrow(RouteNotCalculableException);
  });

  it('EI20.7 · Inválido: sin la sesión iniciada lanza NotLoggedInUserException', async () => {
    const { origen, destino, yaris } = await escenarioBaseConYaris();

    await expect(
      servicio.calcularRutaEconomica(
        'token-invalido',
        {
          origen: { tipo: 'lugar', idLugar: origen.id },
          destino: { tipo: 'lugar', idLugar: destino.id },
          modo: 'COCHE',
        },
        yaris.id,
      ),
    ).rejects.toThrow(NotLoggedInUserException);
  });
});
