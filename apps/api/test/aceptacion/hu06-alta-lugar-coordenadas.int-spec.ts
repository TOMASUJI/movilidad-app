// Prueba de aceptación de la HU06 · Alta de lugar por coordenadas

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { LugaresService } from '../../src/lugares/application/lugares.service.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { CoordinatesOutOfBoundsException, InvalidCoordinatesException, PlaceAlreadyAddedException } from '../../src/lugares/domain/excepciones.js';
import type { Coordenadas } from '../../src/lugares/domain/lugar.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';

describe('HU06 · Alta de lugar por coordenadas', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: LugaresService;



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
    const geocodificadorMock: Geocodificador = {
      async buscar(toponimo) {
        return { nombre: toponimo, latitud: 40.4, longitud: -3.7 };
      },
    };

    servicio = new LugaresService(
      new PrismaLugarRepository(bd.prisma),
      sesion,
      geocodificadorMock,
      procesos,
    );
  });

  afterAll(() => bd.cerrar());


  // ###### BLOQUE 3 ###### Ayuda
  const lugaresDe = (idUsuario: string) =>
    bd.prisma.lugar.findMany({ where: { idUsuario } });

  const usuarioConSesion = async (correo = 'ana@gmail.com') => {
    const usuario = await crearUsuario(bd.prisma, { correo });
    const token = await crearSesion(bd.prisma, usuario.id);
    return { usuario, token };
  };

  const comoCoordenadas = (valor: unknown): Coordenadas => valor as Coordenadas;

  // ###### BLOQUE 4 ###### Escenarios
  it('EV06.1 · da de alta coordenadas correctas', async () => {
    // GIVEN: Ana tiene sesión iniciada y dos lugares guardados
    const { usuario, token } = await usuarioConSesion();
    const lugaresPrevios: Coordenadas[] = [
      { latitud: 39.773534, longitud: -0.153659 },
      { latitud: 40.443333, longitud: -3.694077 },
    ];
    for (const coordenadas of lugaresPrevios) {
      await crearLugar(bd.prisma, usuario.id, {
        nombre: `${coordenadas.latitud}, ${coordenadas.longitud}`,
        ...coordenadas,
      });
    }

    // WHEN: introduce las coordenadas del nuevo lugar
    const coordenada: Coordenadas = { latitud: 40.414721, longitud: -3.683593 };
    const lugarCreado = await servicio.darAltaPorCoordenadas(token, coordenada);

    // THEN: el sistema da de alta el lugar y añade a la lista de lugares de interés,
    // la lista queda [“ 39.773534, -0.153659”, “40.443333, -3.694077”, “40.414721, -3.683593”]
    const guardados = await lugaresDe(usuario.id);
    expect(guardados).toHaveLength(3);
    expect(guardados.find(
      (lugar) => lugar.latitud === coordenada.latitud && lugar.longitud === coordenada.longitud,
    )).toMatchObject(coordenada);
    expect(lugarCreado).toMatchObject({ idUsuario: usuario.id, ...coordenada });
  });

  it('EV06.2 · da de alta el punto seleccionado en el mapa', async () => {
    // GIVEN: Ana tiene sesión iniciada y selecciona un punto del mapa
    const { usuario, token } = await usuarioConSesion();
    const coordenadasMapa: Coordenadas = { latitud: 40.451422, longitud: -3.700947 };

    // WHEN: se envían las coordenadas del punto seleccionado
    await servicio.darAltaPorCoordenadas(token, coordenadasMapa);

    // THEN: el punto queda añadido a la lista de lugares de Ana
    const guardados = await lugaresDe(usuario.id);
    expect(guardados).toHaveLength(1);
    expect(guardados[0]).toMatchObject(coordenadasMapa);
  });

  it.each([
    { caso: '(90, 180)', coordenadas: { latitud: 90, longitud: 180 } },
    { caso: '(-90, -180)', coordenadas: { latitud: -90, longitud: -180 } },
  ])('EV06.3 · acepta los límites de latitud y longitud $caso', async ({ coordenadas }) => {
    // GIVEN: Ana tiene sesión iniciada
    const { usuario, token } = await usuarioConSesion();

    // WHEN: introduce coordenadas en los límites válidos
    await servicio.darAltaPorCoordenadas(token, coordenadas);

    // THEN: las coordenadas límite quedan guardadas
    const guardados = await lugaresDe(usuario.id);
    expect(guardados).toHaveLength(1);
    expect(guardados[0]).toMatchObject(coordenadas);
  });

  it('EV06.4 · acepta las coordenadas (0, 0)', async () => {
    // GIVEN: Ana tiene sesión iniciada
    const { usuario, token } = await usuarioConSesion();
    const coordenadas: Coordenadas = { latitud: 0, longitud: 0 };

    // WHEN: introduce las coordenadas (0, 0)
    await servicio.darAltaPorCoordenadas(token, coordenadas);

    // THEN: el lugar se guarda correctamente
    expect(await lugaresDe(usuario.id)).toMatchObject([expect.objectContaining(coordenadas)]);
  });

  it('EV06.5 · permite las mismas coordenadas para usuarios distintos', async () => {
    // GIVEN: Ana y Manolo tienen sesión iniciada
    const ana = await usuarioConSesion('ana@gmail.com');
    const manolo = await usuarioConSesion('manolo@gmail.com');
    const coordenadas: Coordenadas = { latitud: 40.414721, longitud: -3.683593 };
    await servicio.darAltaPorCoordenadas(ana.token, coordenadas);

    // WHEN: Manolo da de alta el mismo punto
    await servicio.darAltaPorCoordenadas(manolo.token, coordenadas);

    // THEN: cada usuario tiene su propio lugar con esas coordenadas
    expect(await lugaresDe(ana.usuario.id)).toMatchObject([expect.objectContaining(coordenadas)]);
    expect(await lugaresDe(manolo.usuario.id)).toMatchObject([expect.objectContaining(coordenadas)]);
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI06.1 · rechaza latitud y longitud fuera de rango', async () => {
    // GIVEN: Ana tiene sesión iniciada y no tiene lugares
    const { usuario, token } = await usuarioConSesion();

    // WHEN + THEN: las dos coordenadas fuera de rango lanzan CoordinatesOutOfBoundsException
    await expect(
      servicio.darAltaPorCoordenadas(token, { latitud: 180.53534, longitud: 230.646746 }),
    ).rejects.toThrow(CoordinatesOutOfBoundsException);
    expect(await lugaresDe(usuario.id)).toHaveLength(0);
  });

  it('EI06.2 · rechaza únicamente la latitud fuera de rango', async () => {
    // GIVEN: Ana tiene sesión iniciada y no tiene lugares
    const { usuario, token } = await usuarioConSesion();

    // WHEN + THEN: latitud 91 lanza CoordinatesOutOfBoundsException aunque la longitud sea válida
    await expect(
      servicio.darAltaPorCoordenadas(token, { latitud: 91, longitud: 10 }),
    ).rejects.toThrow(CoordinatesOutOfBoundsException);
    expect(await lugaresDe(usuario.id)).toHaveLength(0);
  });

  it('EI06.3 · rechaza únicamente la longitud fuera de rango', async () => {
    // GIVEN: Ana tiene sesión iniciada y no tiene lugares
    const { usuario, token } = await usuarioConSesion();

    // WHEN + THEN: longitud 181 lanza CoordinatesOutOfBoundsException aunque la latitud sea válida
    await expect(
      servicio.darAltaPorCoordenadas(token, { latitud: 10, longitud: 181 }),
    ).rejects.toThrow(CoordinatesOutOfBoundsException);
    expect(await lugaresDe(usuario.id)).toHaveLength(0);
  });

  it('EI06.4 · no guarda dos veces el mismo lugar del usuario', async () => {
    // GIVEN: Ana tiene sesión iniciada y ya guardó un lugar
    const { usuario, token } = await usuarioConSesion();
    const coordenadas: Coordenadas = { latitud: 40.414721, longitud: -3.683593 };
    await servicio.darAltaPorCoordenadas(token, coordenadas);

    // WHEN + THEN: intenta dar de alta de nuevo las mismas coordenadas,
    // no se añade una segunda fila para el mismo usuario
    // y lanza PlaceAlreadyAddedException
    await expect(
      servicio.darAltaPorCoordenadas(token, coordenadas),
    ).rejects.toThrow(PlaceAlreadyAddedException);
    expect(await lugaresDe(usuario.id)).toHaveLength(1);
  });

  it('EI06.5 · rechaza valores no numéricos', async () => {
    // GIVEN: Ana tiene sesión iniciada y no tiene lugares
    const { usuario, token } = await usuarioConSesion();
    const coordenadas = comoCoordenadas({ latitud: 'norte', longitud: 'oeste' });

    // WHEN + THEN: los valores no numéricos lanzan InvalidCoordinatesException
    await expect(servicio.darAltaPorCoordenadas(token, coordenadas))
      .rejects.toThrow(InvalidCoordinatesException);
    expect(await lugaresDe(usuario.id)).toHaveLength(0);
  });

  it.each([
    { caso: 'vacías', coordenadas: {} },
    { caso: 'incompletas', coordenadas: { latitud: 40.4 } },
  ])('EI06.6 · rechaza coordenadas $caso', async ({ coordenadas }) => {
    // GIVEN: Ana tiene sesión iniciada y no tiene lugares
    const { usuario, token } = await usuarioConSesion();

    // WHEN + THEN: las coordenadas vacías o incompletas lanzan InvalidCoordinatesException
    await expect(
      servicio.darAltaPorCoordenadas(token, comoCoordenadas(coordenadas)),
    ).rejects.toThrow(InvalidCoordinatesException);
    expect(await lugaresDe(usuario.id)).toHaveLength(0);
  });

  it('EI06.7 · rechaza la coma como separador decimal', async () => {
    // GIVEN: Ana tiene sesión iniciada y no tiene lugares
    const { usuario, token } = await usuarioConSesion();
    const coordenadas = comoCoordenadas({ latitud: '40,414721', longitud: '-3,683593' });

    // WHEN + THEN: el servicio rechaza las cadenas con coma como separador decimal
    await expect(servicio.darAltaPorCoordenadas(token, coordenadas))
      .rejects.toThrow(InvalidCoordinatesException);
    expect(await lugaresDe(usuario.id)).toHaveLength(0);
  });

  it('EI06.8 · rechaza el alta sin sesión iniciada', async () => {
    // GIVEN: la cuenta de Ana existe, pero no hay una sesión iniciada
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const coordenadas: Coordenadas = { latitud: 40.414721, longitud: -3.683593 };

    // WHEN + THEN: un token inexistente lanza NotLoggedInUserException
    await expect(
      servicio.darAltaPorCoordenadas('token-sin-sesion', coordenadas),
    ).rejects.toThrow(NotLoggedInUserException);
    expect(await lugaresDe(usuario.id)).toHaveLength(0);
  });
});
