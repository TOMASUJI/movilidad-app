// Prueba de aceptación de la HU11 · Alta de vehículo

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  prepararBaseDatosPruebas,
  type BaseDatosPruebas,
} from '../support/base-datos-pruebas.js';
import {
  crearSesion,
  crearUsuario,
  crearVehiculo,
  vaciarBaseDatos,
} from '../support/datos-pruebas.js';
import { VehiculosService } from '../../src/vehiculos/application/vehiculos.service.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import {
  CarAlreadyAddedException,
  CarBrandMissingException,
  CarModelMissingException,
  FuelConsumptionInvalidException,
  LicensePlateInvalidException,
} from '../../src/vehiculos/domain/excepciones.js';
import type { DatosVehiculo } from '../../src/vehiculos/domain/vehiculo.js';

describe('HU11 · Alta de vehículo', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: VehiculosService;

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
    servicio = new VehiculosService(
      new PrismaVehiculoRepository(bd.prisma),
      sesion,
      procesos,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo y ayuda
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

  // Lee de la base de datos los vehículos guardados de un usuario (para los THEN)
  const vehiculosDe = (idUsuario: string) =>
    bd.prisma.vehiculo.findMany({ where: { idUsuario } });

  // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV11.1 · un usuario con sesión da de alta su vehiculo, habiendo dado de alta anteriormente', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y el Toyota Yaris ya registrado
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN: da de alta el Volkswagen Polo
    await servicio.darAlta(token, polo);

    // THEN: tiene los dos vehículos, y el Polo está guardado con sus datos
    const guardados = await vehiculosDe(usuario.id);
    expect(guardados).toHaveLength(2);
    expect(guardados.find((v) => v.matricula === polo.matricula)).toMatchObject(
      polo,
    );
  });

  it('EV11.2 · un usuario con sesión da de alta su vehiculo, sin haber dado de alta anteriormente', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y sin vehículos
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);

    // WHEN: da de alta el Toyota Yaris
    await servicio.darAlta(token, yaris);

    // THEN: tiene un vehículo, el Yaris
    const guardados = await vehiculosDe(usuario.id);
    expect(guardados).toHaveLength(1);
    expect(guardados[0]).toMatchObject(yaris);
  });

  it('EV11.3 · un usuario con sesión da de alta un vehículo eléctrico con consumo en kWh/100 km', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const tesla: DatosVehiculo = {
      matricula: '9999ZZZ',
      marca: 'Tesla',
      modelo: 'Tesla Model 3',
      motor: 'Eléctrico',
      tipoMotor: 'ELECTRICO',
      consumo: 15.0,
    };

    // WHEN: da de alta el Tesla (15 kWh/100 km)
    await servicio.darAlta(token, tesla);

    // THEN: queda guardado como eléctrico con su consumo
    const guardados = await vehiculosDe(usuario.id);
    expect(guardados[0]).toMatchObject({
      tipoMotor: 'ELECTRICO',
      consumo: 15.0,
    });
  });

  it('EV11.4 · un usuario con sesión da de alta su vehiculo, habiendo dado de alta anteriormente un mismo modelo con distinta matrícula', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y el Toyota Yaris 1234DWR registrado
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN: da de alta otro Toyota Yaris con matrícula 5678TYP
    await servicio.darAlta(token, { ...yaris, matricula: '5678TYP' });

    // THEN: tiene los dos
    expect(await vehiculosDe(usuario.id)).toHaveLength(2);
  });

  it('EV11.5 · dos usuarios con sesión dan de alta el mismo vehiculo (con misma matrícula)', async () => {
    // GIVEN: ana@gmail.com tiene el Toyota Yaris 1234DWR y manolo@gmail.com tiene la sesión iniciada
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    await crearVehiculo(bd.prisma, ana.id, yaris);
    const manolo = await crearUsuario(bd.prisma, {
      correo: 'manolo@gmail.com',
    });
    const tokenManolo = await crearSesion(bd.prisma, manolo.id);

    // WHEN: manolo da de alta el mismo Toyota Yaris 1234DWR
    await servicio.darAlta(tokenManolo, yaris);

    // THEN: cada uno tiene su Yaris
    expect(await vehiculosDe(manolo.id)).toHaveLength(1);
    expect(await vehiculosDe(ana.id)).toHaveLength(1);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI11.1 · vehículo duplicado exacto', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y el Toyota Yaris 1234DWR registrado
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN + THEN: dar de alta el mismo Yaris lanza CarAlreadyAddedException...
    await expect(servicio.darAlta(token, yaris)).rejects.toThrow(CarAlreadyAddedException);

    // ...y sigue teniendo un solo vehículo
    expect(await vehiculosDe(usuario.id)).toHaveLength(1);
  });


  it('EI11.2 · matrícula con formato inválido', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y sin vehículos
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);

    // WHEN + THEN: la matrícula 1234DWRH (una letra de más) lanza LicensePlateInvalidException...
    await expect(servicio.darAlta(token, { ...yaris, matricula: '1234DWRH' }))
      .rejects.toThrow(LicensePlateInvalidException);

    // ...y no se ha guardado nada
    expect(await vehiculosDe(usuario.id)).toHaveLength(0);
  });

  it('EI11.3 · consumo negativo o cero', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y sin vehículos
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);

    // WHEN + THEN: un consumo de -10 lanza FuelConsumptionInvalidException...
    await expect(servicio.darAlta(token, { ...yaris, consumo: -10 }))
      .rejects.toThrow(FuelConsumptionInvalidException);

    // ...y no se ha guardado nada
    expect(await vehiculosDe(usuario.id)).toHaveLength(0);
  });

  it('EI11.4 ·  modelo vacío', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y sin vehículos
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);

    // WHEN + THEN: un modelo vacío lanza CarModelMissingException...
    await expect(servicio.darAlta(token, { ...yaris, modelo: '' }))
      .rejects.toThrow(CarModelMissingException);

    // ...y no se ha guardado nada
    expect(await vehiculosDe(usuario.id)).toHaveLength(0);
  });

  it('EI11.5 · marca vacío', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y sin vehículos
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);

    // WHEN + THEN: un modelo vacío lanza CarModelMissingException...
    await expect(servicio.darAlta(token, { ...yaris, marca: '' }))
      .rejects.toThrow(CarBrandMissingException);

    // ...y no se ha guardado nada
    expect(await vehiculosDe(usuario.id)).toHaveLength(0);
  });

  it('EI11.6 · misma matrícula con datos distintos', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y el Toyota Yaris 1234DWR registrado
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN + THEN: dar de alta un Volkswagen Polo con la matrícula 1234DWR lanza CarAlreadyAddedException...
    await expect(servicio.darAlta(token, { ...polo, matricula: yaris.matricula }))
      .rejects.toThrow(CarAlreadyAddedException);

    // ...y el vehículo guardado sigue siendo el Yaris
    const guardados = await vehiculosDe(usuario.id);
    expect(guardados).toHaveLength(1);
    expect(guardados[0]).toMatchObject(yaris);
  });

  it('EI11.7 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: nadie tiene la sesión iniciada
    // WHEN + THEN: dar de alta con un token que no es de ninguna sesión lanza la excepción...
    await expect(servicio.darAlta('token-sin-sesion', yaris))
      .rejects.toThrow(NotLoggedInUserException);

    // ...y no hay ningún vehículo en la base de datos
    expect(await bd.prisma.vehiculo.count()).toBe(0);
  });
});
