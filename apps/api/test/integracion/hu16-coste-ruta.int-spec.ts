import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
import type { PreciosCombustible } from '../../src/precios/application/ports/precios-combustible.js';
import type { PreciosElectricidad } from '../../src/precios/application/ports/precios-electricidad.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { APIConnectionException } from '../../src/rutas/domain/excepciones.js';
import type { RutaCalculada } from '../../src/rutas/domain/ruta.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';

describe('HU16 · Integración del coste de ruta', () => {
  let bd: BaseDatosPruebas;
  let servicio: RutasService;
  let sesion: SesionService;

  // Los dobles fijan precios para comprobar las fórmulas sin depender de datos externos.
  const preciosCombustibleFalsos: PreciosCombustible = {
    precioMedio: vi.fn(async (combustible) => ({
      combustible,
      idProvincia: null,
      eurosPorLitro: 1.5,
      gasolineras: 4,
      fecha: '14/12/2026',
    })),
  };

  const preciosElectricidadFalsos: PreciosElectricidad = {
    precioMedio: vi.fn(async (fecha) => ({
      fecha,
      eurosPorKwh: 0.1848,
      horas: 24,
    })),
  };

  const calculadorQueNoSeUsa: CalculadorRutas = {
    async calcular() {
      throw new Error('HU16 recibe la ruta ya calculada');
    },
    async calcularAlternativas() {
      throw new Error('HU16 no calcula rutas alternativas');
    },
  };

  const geocodificadorQueNoSeUsa: Geocodificador = {
    async buscar() {
      throw new Error('HU16 no usa el geocodificador');
    },
  };

  const ruta: RutaCalculada = {
    distanciaKm: 74.51,
    duracionMinutos: 58,
    trayecto: {
      type: 'LineString',
      coordinates: [
        [-0.05, 39.98],
        [-0.37, 39.47],
      ],
    },
  };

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
    servicio = crearServicio();
  });

  afterAll(async () => {
    if (bd) await bd.cerrar();
  });

  const crearServicio = (
    preciosCombustible: PreciosCombustible = preciosCombustibleFalsos,
    preciosElectricidad: PreciosElectricidad = preciosElectricidadFalsos,
  ): RutasService =>
    new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculadorQueNoSeUsa,
      new FabricaEstrategiaCoste(preciosCombustible, preciosElectricidad),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      geocodificadorQueNoSeUsa,
    );

  it('calcula 7,26 € para 74,51 km, 6,5 L/100 km y 1,50 €/L', async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@trazo.es' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '1234BCD',
      marca: 'Volkswagen',
      modelo: 'Golf',
      motor: '1.0 TSI',
      tipoMotor: 'GASOLINA',
      consumo: 6.5,
    });

    const coste = await servicio.calcularCoste(token, ruta, vehiculo.id);

    expect(coste).toEqual({
      valor: 7.26,
      unidad: 'EUR',
      tipo: 'COMBUSTIBLE',
      precioPorLitro: 1.5,
    });
  });

  it('calcula 2,07 € para un eléctrico con precio de 0,1848 €/kWh', async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@trazo.es' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '1234BCD',
      marca: 'Tesla',
      modelo: 'Model 3',
      motor: 'Eléctrico',
      tipoMotor: 'ELECTRICO',
      consumo: 15,
    });

    const coste = await servicio.calcularCoste(token, ruta, vehiculo.id);

    expect(coste).toEqual({
      valor: 2.07,
      unidad: 'EUR',
      tipo: 'ELECTRICIDAD',
      precioKwh: 0.1848,
    });
  });

  it('propaga APIConnectionException cuando falla el Ministerio', async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@trazo.es' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '1234BCD',
      marca: 'Volkswagen',
      modelo: 'Golf',
      motor: '1.0 TSI',
      tipoMotor: 'GASOLINA',
      consumo: 6.5,
    });
    const preciosFallidos: PreciosCombustible = {
      precioMedio: vi.fn().mockRejectedValue(new APIConnectionException()),
    };

    await expect(crearServicio(preciosFallidos).calcularCoste(token, ruta, vehiculo.id))
      .rejects.toThrow(APIConnectionException);
  });

  it('propaga APIConnectionException cuando falla REE', async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@trazo.es' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehiculo = await crearVehiculo(bd.prisma, usuario.id, {
      matricula: '1234BCD',
      marca: 'Tesla',
      modelo: 'Model 3',
      motor: 'Eléctrico',
      tipoMotor: 'ELECTRICO',
      consumo: 15,
    });
    const preciosElectricidadFallidos: PreciosElectricidad = {
      precioMedio: vi.fn().mockRejectedValue(new APIConnectionException()),
    };

    await expect(crearServicio(preciosCombustibleFalsos, preciosElectricidadFallidos)
      .calcularCoste(token, ruta, vehiculo.id))
      .rejects.toThrow(APIConnectionException);
  });
});
