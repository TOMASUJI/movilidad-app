// Prueba de aceptación de la HU14 · Modificar vehículo
// Prueba de aceptación de la HU14 · Modificar vehículo

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { VehiculosService } from '../../src/vehiculos/application/vehiculos.service.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import {
  EngineTypeInvalidException,
  FuelConsumptionInvalidException,
  LicensePlateChangeException,
  VehicleCurrentlyUsingException,
} from '../../src/vehiculos/domain/excepciones.js';
import type { DatosVehiculo, TipoMotor } from '../../src/vehiculos/domain/vehiculo.js';

describe('HU14 · Modificar vehículo', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: VehiculosService;
  let procesos: MemoriaRegistroProcesos; // Fuera del beforeEach: EI14.5 lo usa para simular un vehículo en uso

  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    procesos = new MemoriaRegistroProcesos();
    const sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      procesos,
    );
    servicio = new VehiculosService(
      new PrismaVehiculoRepository(bd.prisma),
      sesion,
      procesos,
    );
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
  it('EV14.1 · un usuario con sesión modifica el consumo de un vehículo', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y vehículos = ["Toyota Yaris", "Volkswagen Polo"]
    const { token, vehYaris } = await anaConYarisYPolo();

    // WHEN: cambia el consumo del Toyota Yaris a 7,0
    await servicio.modificarVehiculo(token, vehYaris.id, { consumo: 7.0 });

    // THEN: el consumo es 7,0 y el resto de datos no cambia
    expect(await leerVehiculo(vehYaris.id)).toMatchObject({ ...yaris, consumo: 7.0 });
  });

    it('EV14.2 · un usuario con sesión cambia el modelo de un vehículo', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y vehículos = ["Toyota Yaris", "Volkswagen Polo"]
    const { token, vehYaris } = await anaConYarisYPolo();

    // WHEN: cambia el modelo del Toyota Yaris a "Toyota Yaris Cross"
    await servicio.modificarVehiculo(token, vehYaris.id, { modelo: 'Toyota Yaris Cross' });

    // THEN: el modelo es el nuevo y el resto no cambia
    expect(await leerVehiculo(vehYaris.id)).toMatchObject({ ...yaris, modelo: 'Toyota Yaris Cross' });
  });

  it('EV14.3 · un usuario con sesión cambia el tipo de motor de un vehículo', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y vehículos = ["Toyota Yaris", "Volkswagen Polo"]
    const { token, vehYaris } = await anaConYarisYPolo();

    // WHEN: cambia el motor del Toyota Yaris a "1,5 L gasolina" (GASOLINA)
    const cambios = { motor: '1,5 L gasolina', tipoMotor: 'GASOLINA' as const };
    await servicio.modificarVehiculo(token, vehYaris.id, cambios);

    // THEN: motor y tipo de motor son los nuevos y el resto no cambia
    expect(await leerVehiculo(vehYaris.id)).toMatchObject({ ...yaris, ...cambios });
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI14.1 · Inválido: el sistema no permite cambiar la matrícula, dato no modificable', async () => {
    const { token, vehYaris } = await anaConYarisYPolo();

    await expect(servicio.modificarVehiculo(token, vehYaris.id, { matricula: '4564TWR' }))
      .rejects.toThrow(LicensePlateChangeException);

    expect(await leerVehiculo(vehYaris.id)).toMatchObject(yaris);
  });

  it('EI14.2a · Inválido: el sistema no permite un consumo negativo', async () => {
    const { token, vehYaris } = await anaConYarisYPolo();

    await expect(servicio.modificarVehiculo(token, vehYaris.id, { consumo: -1 }))
      .rejects.toThrow(FuelConsumptionInvalidException);

    expect(await leerVehiculo(vehYaris.id)).toMatchObject(yaris);
  });

  it('EI14.2b · Inválido: el sistema no permite un consumo cero', async () => {
    const { token, vehYaris } = await anaConYarisYPolo();

    await expect(servicio.modificarVehiculo(token, vehYaris.id, { consumo: 0 }))
      .rejects.toThrow(FuelConsumptionInvalidException);

    expect(await leerVehiculo(vehYaris.id)).toMatchObject(yaris);
  });

  it('EI14.3 · Inválido: el sistema no permite un consumo no numérico', async () => {
    const { token, vehYaris } = await anaConYarisYPolo();

    // 'abc' as unknown as number: engañamos al compilador para simular un dato que llega mal desde fuera
    await expect(servicio.modificarVehiculo(token, vehYaris.id, { consumo: 'abc' as unknown as number }))
      .rejects.toThrow(FuelConsumptionInvalidException);

    expect(await leerVehiculo(vehYaris.id)).toMatchObject(yaris);
  });

  it('EI14.4 · Inválido: el sistema no permite un tipo de motor inexistente', async () => {
    const { token, vehYaris } = await anaConYarisYPolo();

    await expect(servicio.modificarVehiculo(token, vehYaris.id, { tipoMotor: 'PLUTONIO' as unknown as TipoMotor }))
      .rejects.toThrow(EngineTypeInvalidException);

    expect(await leerVehiculo(vehYaris.id)).toMatchObject(yaris);
  });

  it('EI14.5 · Inválido: el sistema no permite modificar un vehículo en uso en un cálculo', async () => {
    const { usuario, token, vehYaris } = await anaConYarisYPolo();
    await procesos.iniciar(usuario.id, vehYaris.id);   // El Yaris está en un cálculo en marcha

    await expect(servicio.modificarVehiculo(token, vehYaris.id, { consumo: 7.0 }))
      .rejects.toThrow(VehicleCurrentlyUsingException);

    expect(await leerVehiculo(vehYaris.id)).toMatchObject(yaris);
  });

  it('EI14.6 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: ana tiene el Yaris pero se usa un token que no es de ninguna sesión
    const { vehYaris } = await anaConYarisYPolo();

    await expect(servicio.modificarVehiculo('token-sin-sesion', vehYaris.id, { consumo: 7.0 }))
      .rejects.toThrow(NotLoggedInUserException);

    expect(await leerVehiculo(vehYaris.id)).toMatchObject(yaris);
  });
});
