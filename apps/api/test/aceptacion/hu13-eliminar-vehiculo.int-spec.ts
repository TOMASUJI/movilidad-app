// Prueba de aceptación de la HU13 · Eliminar vehículo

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
import { VehicleCurrentlyUsingException } from '../../src/vehiculos/domain/excepciones.js';
import type { DatosVehiculo } from '../../src/vehiculos/domain/vehiculo.js';

describe('HU13 · Eliminar vehículo', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: VehiculosService;
  let procesos: MemoriaRegistroProcesos; // Fuera del beforeEach: EI13.1 lo usa para simular un vehículo en uso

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
  it('EV13.1 · un usuario con sesión elimina un vehículo que no está en uso', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y vehículos = ["Toyota Yaris", "Volkswagen Polo"]
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehYaris = await crearVehiculo(bd.prisma, usuario.id, yaris);
    await crearVehiculo(bd.prisma, usuario.id, polo);

    // WHEN: elimina el Toyota Yaris
    await servicio.eliminarVehiculo(token, vehYaris.id);

    // THEN: solo le queda el Volkswagen Polo
    const restantes = await vehiculosDe(usuario.id);
    expect(restantes).toHaveLength(1);
    expect(restantes[0].matricula).toBe(polo.matricula);
  });

  it('EV13.2 · un usuario con sesión elimina su único vehículo', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y un único vehículo ["Toyota Yaris"]
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehYaris = await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN: elimina el Toyota Yaris
    await servicio.eliminarVehiculo(token, vehYaris.id);

    // THEN: se queda sin vehículos
    expect(await vehiculosDe(usuario.id)).toHaveLength(0);
  });

  it('EV13.3 · un usuario con sesión elimina un vehículo favorito', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, el Toyota Yaris (favorito) y el Volkswagen Polo
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehYaris = await crearVehiculo(bd.prisma, usuario.id, {
      ...yaris,
      favorito: true,
    });
    await crearVehiculo(bd.prisma, usuario.id, polo);

    // WHEN: elimina el Toyota Yaris
    await servicio.eliminarVehiculo(token, vehYaris.id);

    // THEN: solo le queda el Volkswagen Polo
    const restantes = await vehiculosDe(usuario.id);
    expect(restantes).toHaveLength(1);
    expect(restantes[0].matricula).toBe(polo.matricula);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI13.1 · Inválido: el sistema no permite eliminar un vehículo si está en uso en un cálculo', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, vehículos = ["Toyota Yaris", "Volkswagen Polo"]
    //        y el Toyota Yaris en uso en un proceso activo
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const vehYaris = await crearVehiculo(bd.prisma, usuario.id, yaris);
    await crearVehiculo(bd.prisma, usuario.id, polo);
    await procesos.iniciar(usuario.id, vehYaris.id);

    // WHEN + THEN: eliminar el Toyota Yaris lanza VehicleCurrentlyUsingException...
    await expect(servicio.eliminarVehiculo(token, vehYaris.id)).rejects.toThrow(
      VehicleCurrentlyUsingException,
    );

    // ...y sigue teniendo los dos vehículos
    expect(await vehiculosDe(usuario.id)).toHaveLength(2);
  });

  it('EI13.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: ana@gmail.com tiene el Toyota Yaris pero no tiene la sesión iniciada
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const vehYaris = await crearVehiculo(bd.prisma, usuario.id, yaris);

    // WHEN + THEN: eliminarlo con un token que no es de ninguna sesión lanza la excepción...
    await expect(
      servicio.eliminarVehiculo('token-sin-sesion', vehYaris.id),
    ).rejects.toThrow(NotLoggedInUserException);

    // ...y el vehículo sigue ahí
    expect(await vehiculosDe(usuario.id)).toHaveLength(1);
  });
});
