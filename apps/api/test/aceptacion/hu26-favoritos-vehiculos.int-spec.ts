// Prueba de aceptación de la HU26 · Favoritos de vehículos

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
import { FavoriteLimitExceededException } from '../../src/vehiculos/domain/excepciones.js';
import type { DatosVehiculo } from '../../src/vehiculos/domain/vehiculo.js';

describe('HU26 · Favoritos de vehículos', () => {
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
      new PrismaUsuarioRepository(bd.prisma), new PrismaSesionRepository(bd.prisma), new Argon2Cifrador(), procesos,
    );
    servicio = new VehiculosService(new PrismaVehiculoRepository(bd.prisma), sesion, procesos);
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo y ayuda
  const yaris: DatosVehiculo = {
    matricula: '1234DWR', marca: 'Toyota', modelo: 'Toyota Yaris', motor: '1,5 L híbrido', tipoMotor: 'HIBRIDO', consumo: 6.0,
  };
  const polo: DatosVehiculo = {
    matricula: '5678TYP', marca: 'Volkswagen', modelo: 'Volkswagen Polo', motor: '1,0 L gasolina', tipoMotor: 'GASOLINA', consumo: 5.2,
  };
  const golf: DatosVehiculo = {
    matricula: '9012BCD', marca: 'Volkswagen', modelo: 'Volkswagen Golf', motor: '1,5 L gasolina', tipoMotor: 'GASOLINA', consumo: 6.0,
  };

  // Matrículas de los favoritos del usuario, leídas de la base de datos (para los THEN)
  const matriculasFavoritas = async (idUsuario: string) =>
    (await bd.prisma.vehiculo.findMany({ where: { idUsuario, favorito: true } })).map((v) => v.matricula);

    // ###### BLOQUE 4 ###### Escenario válido
  it('EV26.1 · marcar un vehículo como favorito', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada y vehículos = ["Toyota Yaris", "Volkswagen Polo"], ninguno favorito
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    await crearVehiculo(bd.prisma, usuario.id, yaris);
    const vehPolo = await crearVehiculo(bd.prisma, usuario.id, polo);

    // WHEN: marca el Volkswagen Polo como favorito
    await servicio.marcarFavorito(token, vehPolo.id);

    // THEN: el Polo es favorito y el Yaris no
    expect(await matriculasFavoritas(usuario.id)).toEqual([polo.matricula]);
  });

    // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI26.1 · con cinco favoritos, FavoriteLimitExceededException y el Golf no cambia', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, cinco vehículos favoritos y el Golf, que no lo es
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    for (let i = 1; i <= 5; i++) {
      await crearVehiculo(bd.prisma, usuario.id, { ...polo, matricula: `${1000 + i}BCD`, favorito: true });
    }
    const vehGolf = await crearVehiculo(bd.prisma, usuario.id, golf);

    // WHEN + THEN: marcar el Golf lanza FavoriteLimitExceededException...
    await expect(servicio.marcarFavorito(token, vehGolf.id)).rejects.toThrow(FavoriteLimitExceededException);

    // ...el Golf sigue sin ser favorito y sigue habiendo cinco favoritos
    const favoritas = await matriculasFavoritas(usuario.id);
    expect(favoritas).toHaveLength(5);
    expect(favoritas).not.toContain(golf.matricula);
  });

  it('EI26.2 · sin la sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: ana tiene el Polo, pero se usa un token que no es de ninguna sesión
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const vehPolo = await crearVehiculo(bd.prisma, usuario.id, polo);

    // WHEN + THEN: marcarlo lanza la excepción...
    await expect(servicio.marcarFavorito('token-sin-sesion', vehPolo.id)).rejects.toThrow(NotLoggedInUserException);

    // ...y no hay ningún favorito
    expect(await matriculasFavoritas(usuario.id)).toHaveLength(0);
  });
});

