// Prueba de integración de la HU21 · Calcular la ruta más ecológica

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import {crearLugar, crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import {APIConnectionException, InvalidDestinationException, NoVehicleSelectedException, RouteNotCalculableException } from '../../src/rutas/domain/excepciones.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import type { RutaRepository } from '../../src/rutas/application/ports/ruta.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import type { Coordenadas, DatosLugar } from '../../src/lugares/domain/lugar.js';
import type {
  DatosRuta,
  LineaRuta,
  ModoTransporte,
  Ruta,
  RutaCalculada,
  RutaCandidata,
} from '../../src/rutas/domain/ruta.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';

const trayectoBase: LineaRuta = {
  type: 'LineString',
  coordinates: [
    [-3.7038, 40.4469],
    [-3.6921, 40.4462],
  ],
};

// Doble de pruebas para la API de rutas con alternativas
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

// Doble mínimo de RutaRepository (HU21 solo calcula, no persiste rutas)
class RutaRepositoryPruebas implements RutaRepository {
  async guardar(_idUsuario: string, _datos: DatosRuta): Promise<Ruta> {
    throw new Error('No usado en HU21');
  }
  async buscarPorId(_idUsuario: string, _id: string): Promise<Ruta | null> {
    return null;
  }
  async listarPorUsuario(_idUsuario: string): Promise<Ruta[]> {
    return [];
  }
  async eliminarRuta(_idUsuario: string, _id: string): Promise<void> {}
  async buscarDuplicada(): Promise<Ruta | null> {
    throw new Error('No usado en HU21');
  }
  async actualizarFavorito(): Promise<void> {
    throw new Error('No usado en HU21');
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

describe('HU21 · Calcular la ruta más ecológica', () => {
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
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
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

  // GIVEN común: usuario con sesión, lugares guardados y Toyota Yaris gasolina (6,0 L/100km)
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
  it('EV21.1 · Válido: ruta de menor impacto con método coche', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    // Ruta A: 25 km -> 3,465 kg CO2 | Ruta B: 15 km -> 2,079 kg CO2
    calculadorRutas.alternativas = [
      { distanciaKm: 25, duracionMinutos: 20, trayecto: trayectoBase },
      { distanciaKm: 15, duracionMinutos: 24, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEcologica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    expect(resultado.distanciaKm).toBe(15);
    expect(resultado.emisionesKgCO2).toBeCloseTo(2.079, 2);
    expect(resultado.unidadEmisiones).toBe('kg CO2');
  });

  it('EV21.2 · Válido: dos rutas con distintas emisiones, se elige la menor', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    // Ruta A (urbana congestionada, mayor emisión explícita) vs Ruta B (fluida, menor emisión)
    calculadorRutas.alternativas = [
      { distanciaKm: 12, duracionMinutos: 25, emisionesKgCO2: 2.9, trayecto: trayectoBase },
      { distanciaKm: 14, duracionMinutos: 18, emisionesKgCO2: 1.85, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEcologica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    expect(resultado.distanciaKm).toBe(14);
    expect(resultado.emisionesKgCO2).toBeCloseTo(1.85, 2);
  });

  it('EV21.3 · Válido: vehículo eléctrico frente a gasolina', async () => {
    const { usuario, token, origen, destino, yaris } = await escenarioBaseConYaris();
    const zoe = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '5678ELC',
      marca: 'Renault',
      modelo: 'Zoe',
      motor: 'R135',
      tipoMotor: 'ELECTRICO',
      consumo: 15.0,
    });
    calculadorRutas.alternativas = [
      { distanciaKm: 20, duracionMinutos: 22, trayecto: trayectoBase },
    ];

    const solicitud = {
      origen: { tipo: 'lugar' as const, idLugar: origen.id },
      destino: { tipo: 'lugar' as const, idLugar: destino.id },
      modo: 'COCHE' as const,
    };

    const rutaGasolina = await servicio.calcularRutaEcologica(token, solicitud, yaris.id);
    const rutaElectrico = await servicio.calcularRutaEcologica(token, solicitud, zoe.id);

    expect(rutaElectrico.emisionesKgCO2).toBe(0);
    expect(rutaElectrico.emisionesKgCO2).toBeLessThan(rutaGasolina.emisionesKgCO2);
  });

  it('EV21.4 · Válido: método a pie o bicicleta (impacto nulo o mínimo)', async () => {
    const { token, origen, destino } = await escenarioBaseConYaris();
    calculadorRutas.alternativas = [
      { distanciaKm: 4.2, duracionMinutos: 18, trayecto: trayectoBase },
      { distanciaKm: 3.8, duracionMinutos: 15, trayecto: trayectoBase },
    ];

    const rutaBici = await servicio.calcularRutaEcologica(token, {
      origen: { tipo: 'lugar', idLugar: origen.id },
      destino: { tipo: 'lugar', idLugar: destino.id },
      modo: 'BICICLETA',
    });

    const rutaAPie = await servicio.calcularRutaEcologica(token, {
      origen: { tipo: 'lugar', idLugar: origen.id },
      destino: { tipo: 'lugar', idLugar: destino.id },
      modo: 'A_PIE',
    });

    expect(rutaBici.emisionesKgCO2).toBe(0);
    expect(rutaBici.duracionMinutos).toBe(15);
    expect(rutaAPie.emisionesKgCO2).toBe(0);
    expect(rutaAPie.duracionMinutos).toBe(15);
  });

  it('EV21.5 · Válido: empate en impacto, se aplica el desempate definido (menor duración)', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    // Ambas rutas tienen 20 km (mismo impacto de 2,772 kg CO2), pero la segunda tarda 18 min frente a 26 min
    calculadorRutas.alternativas = [
      { distanciaKm: 20, duracionMinutos: 26, trayecto: trayectoBase },
      { distanciaKm: 20, duracionMinutos: 18, trayecto: trayectoBase },
    ];

    const resultado = await servicio.calcularRutaEcologica(
      token,
      {
        origen: { tipo: 'lugar', idLugar: origen.id },
        destino: { tipo: 'lugar', idLugar: destino.id },
        modo: 'COCHE',
      },
      yaris.id,
    );

    expect(resultado.emisionesKgCO2).toBeCloseTo(2.772, 2);
    expect(resultado.duracionMinutos).toBe(18);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI21.1 · Inválido: sin conexión con la API lanza APIConnectionException', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    calculadorRutas.disponible = false;

    await expect(
      servicio.calcularRutaEcologica(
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

  it('EI21.2 · Inválido: método de movilidad inválido lanza RouteNotCalculableException', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();

    await expect(
      servicio.calcularRutaEcologica(
        token,
        {
          origen: { tipo: 'lugar', idLugar: origen.id },
          destino: { tipo: 'lugar', idLugar: destino.id },
          modo: 'PATINETE' as unknown as ModoTransporte,
        },
        yaris.id,
      ),
    ).rejects.toThrow(RouteNotCalculableException);
  });

  it('EI21.3 · Inválido: origen o destino inválidos lanza InvalidDestinationException', async () => {
    const { token, origen, yaris } = await escenarioBaseConYaris();

    await expect(
      servicio.calcularRutaEcologica(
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

  it('EI21.4 · Inválido: sin ruta posible lanza RouteNotCalculableException', async () => {
    const { token, origen, destino, yaris } = await escenarioBaseConYaris();
    calculadorRutas.alternativas = [];

    await expect(
      servicio.calcularRutaEcologica(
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

  it('EI21.5 · Inválido: coche sin vehículo seleccionado lanza NoVehicleSelectedException', async () => {
    const { token, origen, destino } = await escenarioBaseConYaris();

    await expect(
      servicio.calcularRutaEcologica(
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

  it('EI21.6 · Inválido: sin la sesión iniciada lanza NotLoggedInUserException', async () => {
    const { origen, destino, yaris } = await escenarioBaseConYaris();

    await expect(
      servicio.calcularRutaEcologica(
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
