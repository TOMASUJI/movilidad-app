// Prueba de aceptación de la HU12 · Listar vehículos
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
import { NoVehiclesRegisteredException } from '../../src/vehiculos/domain/excepciones.js';
import type { DatosVehiculo } from '../../src/vehiculos/domain/vehiculo.js';

describe('HU12 · Listar vehículos', () => {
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

  // ###### BLOQUE 3 ###### Datos de ejemplo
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
  const ibiza: DatosVehiculo = {
    matricula: '1234BCD',
    marca: 'Seat',
    modelo: 'Seat Ibiza',
    motor: '1,0 L gasolina',
    tipoMotor: 'GASOLINA',
    consumo: 5.0,
  };

  // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV12.1 · un usuario con sesión ve sus vehículos', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y el Toyota Yaris; manolo@gmail.com tiene el Volkswagen Polo
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    await crearVehiculo(bd.prisma, ana.id, yaris);
    const manolo = await crearUsuario(bd.prisma, {
      correo: 'manolo@gmail.com',
    });
    await crearVehiculo(bd.prisma, manolo.id, polo);

    // WHEN: ana pide su lista
    const lista = await servicio.listar(token);

    // THEN: solo aparece su Yaris, no el Polo de manolo
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject(yaris);
  });

  it('EV12.2 · un usuario con varios vehículos los ve todos', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y tres vehículos
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearVehiculo(bd.prisma, usuario.id, yaris);
    await crearVehiculo(bd.prisma, usuario.id, polo);
    await crearVehiculo(bd.prisma, usuario.id, ibiza);

    // WHEN: pide la lista
    const lista = await servicio.listar(token);

    // THEN: aparecen los tres
    expect(lista).toHaveLength(3);
    expect(lista.map((v) => v.matricula)).toEqual(
      expect.arrayContaining([
        yaris.matricula,
        polo.matricula,
        ibiza.matricula,
      ]),
    );
  });

  it('EV12.3 · los favoritos salen primero', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada; primero el Yaris (no favorito), después Polo e Ibiza (favoritos)
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearVehiculo(bd.prisma, usuario.id, yaris);
    await crearVehiculo(bd.prisma, usuario.id, { ...polo, favorito: true });
    await crearVehiculo(bd.prisma, usuario.id, { ...ibiza, favorito: true });

    // WHEN: pide la lista
    const lista = await servicio.listar(token);

    // THEN: los dos favoritos van antes y el Yaris el último
    expect(lista).toHaveLength(3);
    expect(lista[0].favorito).toBe(true);
    expect(lista[1].favorito).toBe(true);
    expect(lista[2].matricula).toBe(yaris.matricula);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI12.1 · un usuario sin vehículos registrados no obtiene lista', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y ningún vehículo
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);

    // WHEN + THEN: al pedir la lista salta NoVehiclesRegisteredException
    await expect(servicio.listar(token)).rejects.toThrow(
      NoVehiclesRegisteredException,
    );
  });

  it('EI12.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: nadie tiene la sesión iniciada
    // WHEN + THEN: pedir la lista con un token que no es de ninguna sesión lanza la excepción
    await expect(servicio.listar('token-sin-sesion')).rejects.toThrow(
      NotLoggedInUserException,
    );
  });
});
