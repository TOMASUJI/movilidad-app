// Prueba de aceptación de la HU17 · Coste en calorias

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  prepararBaseDatosPruebas,
  type BaseDatosPruebas,
} from '../support/base-datos-pruebas.js';
import {
  calculadorRutasFalso,
  crearLugar,
  crearSesion,
  crearUsuario,
  solicitudCoste,
  vaciarBaseDatos,
} from '../support/datos-pruebas.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { DatosLugar } from '../../src/lugares/domain/lugar.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import { NoCaloriesAvailableException, RouteNotFoundException, RouteUnavailableException } from '../../src/rutas/domain/excepciones.js';
import { SolicitudCosteRuta } from '../../src/rutas/domain/ruta.js';
import { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';

describe('HU17 · Coste en calorias', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let servicio: RutasService;


  beforeAll(async () => {
    bd = await prepararBaseDatosPruebas();
  });

  const geocodificadorNoUsado: Geocodificador = {
    async buscar() {
      throw new Error('HU17 no usa el geocodificador');
    },
  };

  beforeEach(async () => {
    await vaciarBaseDatos(bd.prisma);
    const procesos = new MemoriaRegistroProcesos();
    const sesion = new SesionService(
      new PrismaUsuarioRepository(bd.prisma),
      new PrismaSesionRepository(bd.prisma),
      new Argon2Cifrador(),
      procesos,
    );
    servicio = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculadorDePrueba,
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      new PrismaVehiculoRepository(bd.prisma),
      new PrismaLugarRepository(bd.prisma),
      geocodificadorNoUsado,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Datos de ejemplo y ayuda

  const calculadorDePrueba: CalculadorRutas = {
    async calcular(origen, destino) {
      return {
        ...calculadorRutasFalso(),
        trayecto: {
          type: 'LineString',
          coordinates: [
            [origen.longitud, origen.latitud],
            [destino.longitud, destino.latitud],
          ],
        },
      };
    },
    async calcularAlternativas() {
      throw new Error('HU17 no calcula alternativas');
    }
  };

  const kcalEsperadas = (met: number, duracionMinutos: number) =>
    Math.round(met * 70 * (duracionMinutos / 60));

  const casa: DatosLugar = {
    nombre: 'Cuatro Caminos, C. de Teruel, 33',
    latitud: 40.451422,
    longitud: -3.700947,
  };
  const trabajo: DatosLugar = {
    nombre: 'Nuevos Ministerios, Ministerio de Transportes y Movilidad Sostenible',
    latitud: 40.44433028702987,
    longitud: -3.6932596463313945,
  };

  // GIVEN común: ana@gmail.com con sesión y los dos lugares dados de alta
  const anaConLugares = async () => {
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const origen = await crearLugar(bd.prisma, usuario.id, casa);
    const destino = await crearLugar(bd.prisma, usuario.id, trabajo);
    return { usuario, token, origen, destino };
  };

  // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV17.1 · un usuario con sesión selecciona la opción de ruta a pie', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada, seleccionada y calculada una ruta entre [“Casa-Cuatro Caminos”, “Trabajo-Nuevos Ministerios”]
    //  y seleccionado el método de transporte a pie
    const { token } = await anaConLugares();
    const datosRutaCalculada = solicitudCoste({modo: 'A_PIE'});

    // WHEN: el usuario quiere que se calculen las calorías que se gastarán en el trayecto
    const coste = await servicio.calcularCalorias(token, datosRutaCalculada);

    // THEN: el sistema muestra una estimación de las calorías que se gastarán durante el trayecto.
    expect(coste).toMatchObject({ unidad: 'kcal', tipo: 'CALORIAS' });
    expect(coste.valor).toBe(kcalEsperadas(4,datosRutaCalculada.duracionMinutos));
  });

  it('EV17.2 · ruta en bicicleta', async () => {
    // GIVEN: ana@gmail.com con sesión, ruta calculada entre Casa y Trabajo y método bicicleta
    const { token } = await anaConLugares();
    const datosRutaCalculada = solicitudCoste({ modo: 'BICICLETA' });

    // WHEN: quiere que se calculen las calorías del trayecto
    const coste = await servicio.calcularCalorias(token, datosRutaCalculada);

    // THEN: el sistema muestra una estimación en kcal, mayor que cero
    expect(coste).toMatchObject({ unidad: 'kcal', tipo: 'CALORIAS' });
    expect(coste.valor).toBe(kcalEsperadas(6.8,datosRutaCalculada.duracionMinutos));
  });

  it('EV17.3 · distancia  con el mismo método, calorías mayores', async () => {
    // GIVEN: ana@gmail.com con sesión y dos rutas a pie, una con el doble de distancia que la otra
    const { token } = await anaConLugares();
    const rutaCorta = solicitudCoste({ modo: 'A_PIE', distanciaKm: 2 });
    const rutaLarga = solicitudCoste({ modo: 'A_PIE', distanciaKm: 4 });

    // WHEN: calcula las calorías de ambas
    const corta = await servicio.calcularCalorias(token, rutaCorta);
    const larga = await servicio.calcularCalorias(token, rutaLarga);

    // THEN: la ruta larga gasta más calorías
    expect(corta.valor).toBe(kcalEsperadas(4, rutaCorta.duracionMinutos));
    expect(larga.valor).toBe(kcalEsperadas(4, rutaLarga.duracionMinutos));
    expect(larga.valor).toBeGreaterThan(corta.valor);
  });

  it('EV17.4 · valores fijos: calorías exactas', async () => {
    // GIVEN: ana@gmail.com con sesión, peso 70 kg y una ruta a pie de 5 km
    const { token } = await anaConLugares();
    const datosRutaCalculada = solicitudCoste({
      modo: 'A_PIE',
      distanciaKm: 5,
    });

    // WHEN: calcula las calorías
    const coste = await servicio.calcularCalorias(token, datosRutaCalculada);

    // THEN: coinciden con la fórmula acordada (ej. 4 kcal × kg × h = 175 kcal)
    expect(coste.valor).toBe(kcalEsperadas(4, datosRutaCalculada.duracionMinutos));
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI17.1 · método coche', async () => {
    // GIVEN: ana@gmail.com con la sesión iniciada , seleccionada y calculada una ruta entre [“Casa-Cuatro Caminos”, “Trabajo-Nuevos Ministerios”]
    // y el método seleccionado es coche.
    const usuario = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, usuario.id);
    const origen = await crearLugar(bd.prisma, usuario.id, casa);
    const destino = await crearLugar(bd.prisma, usuario.id, trabajo);
    const datosRutaCalculada = solicitudCoste({modo: 'COCHE', });


    // WHEN + THEN:  el usuario quiere que se calculen las calorías que se gastarán en el trayecto
    // el sistema lanza la excepción “NoCaloriesAvailableException”y no muestra el coste.
    await expect(servicio.calcularCalorias(token, datosRutaCalculada)).rejects.toThrow(NoCaloriesAvailableException);

    });


  it('EI17.2 · ruta aún no calculada', async () => {
    // GIVEN: ana@gmail.com con sesión y método a pie, pero sin ruta calculada
    const { token } = await anaConLugares();
    const sinRuta: SolicitudCosteRuta = {
      distanciaKm: 0,
      duracionMinutos: 0,
      modo: 'A_PIE',
    }

    // WHEN + THEN: lanza RouteUnavailableException
    await expect(servicio.calcularCalorias(token, sinRuta))
      .rejects.toThrow(RouteUnavailableException);
  });

  it('EI17.3 · usuario sin sesión iniciada', async () => {
    await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const datosRutaCalculada = solicitudCoste({ modo: 'A_PIE' });

    await expect(
      servicio.calcularCalorias('token-sin-sesion', datosRutaCalculada),
    ).rejects.toThrow(NotLoggedInUserException);
  });

});
