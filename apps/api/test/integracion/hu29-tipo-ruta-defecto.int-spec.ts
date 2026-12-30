// Prueba de integración de la HU29 · Selección automática del tipo de ruta por defecto
// Usa un CalculadorRutas falso para distinguir con certeza entre ruta más rápida y más corta.

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import { PreferenciasService } from '../../src/preferencias/application/preferencias.service.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import type { CalculadorRutas } from '../../src/rutas/application/ports/calculadora-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import type { RutaCalculada } from '../../src/rutas/domain/ruta.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';

describe('HU29 · Aplicación del tipo de ruta por defecto', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let preferencias: PreferenciasService;
  let rutas: RutasService;

  const rutaRapida: RutaCalculada = {
    distanciaKm: 12,
    duracionMinutos: 10,
    trayecto: {
      type: 'LineString',
      coordinates: [
        [-3.7037, 40.4469],
        [-3.6919, 40.4466],
      ],
    },
  };

  const rutaCorta: RutaCalculada = {
    distanciaKm: 5,
    duracionMinutos: 25,
    trayecto: {
      type: 'LineString',
      coordinates: [
        [-3.7037, 40.4469],
        [-3.6919, 40.4466],
      ],
    },
  };

  const calculadorFalso: CalculadorRutas = {
    calcular: async () => rutaRapida,
    calcularAlternativas: async () => [rutaRapida, rutaCorta],
  };

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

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
    const repositorioVehiculos = new PrismaVehiculoRepository(bd.prisma);
    preferencias = new PreferenciasService(
      sesion,
      new PrismaUsuarioRepository(bd.prisma),
      repositorioVehiculos,
    );
    rutas = new RutasService(
      new PrismaRutaRepository(bd.prisma),
      sesion,
      calculadorFalso,
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      repositorioVehiculos,
      new PrismaLugarRepository(bd.prisma),
      geocodificadorQueNoSeUsa,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Ayuda
  const casa = { nombre: 'Cuatro Caminos', alias: 'Casa', latitud: 40.4469, longitud: -3.7037 };
  const trabajo = { nombre: 'Nuevos Ministerios', alias: 'Trabajo', latitud: 40.4466, longitud: -3.6919 };

  async function prepararEscenario() {
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    const lugarCasa = await crearLugar(bd.prisma, ana.id, casa);
    const lugarTrabajo = await crearLugar(bd.prisma, ana.id, trabajo);
    const solicitud = {
      origen: { tipo: 'lugar' as const, idLugar: lugarCasa.id },
      destino: { tipo: 'lugar' as const, idLugar: lugarTrabajo.id },
      modo: 'COCHE' as const,
    };
    return { ana, token, solicitud };
  }

  const preferenciaGuardada = async (idUsuario: string) =>
    (await bd.prisma.usuario.findUnique({ where: { id: idUsuario } }))?.tipoRutaDefecto;

  // ###### BLOQUE 4 ###### Escenarios
  it('EV29.4 · al calcular sin elegir tipo, aplica el tipo por defecto guardado', async () => {
    // GIVEN: Ana tiene «CORTA» como tipo de ruta por defecto
    const { ana, token, solicitud } = await prepararEscenario();
    await bd.prisma.usuario.update({
      where: { id: ana.id },
      data: { tipoRutaDefecto: 'CORTA' },
    });

    // WHEN: calcula la ruta sin indicar tipo
    const resultado = await rutas.calcularRutaSegunPreferencia(token, solicitud);

    // THEN: se devuelve la ruta más corta (5 km / 25 min), no la más rápida
    expect(resultado).toEqual(rutaCorta);
    expect(await preferenciaGuardada(ana.id)).toBe('CORTA');
  });

  it('EV29.5 · elegir otro tipo solo en un cálculo no cambia el predeterminado', async () => {
    // GIVEN: Ana tiene «CORTA» como tipo por defecto
    const { ana, token, solicitud } = await prepararEscenario();
    await bd.prisma.usuario.update({
      where: { id: ana.id },
      data: { tipoRutaDefecto: 'CORTA' },
    });

    // WHEN: pide puntualmente una ruta «RAPIDA»
    const resultado = await rutas.calcularRutaSegunPreferencia(token, solicitud, 'RAPIDA');

    // THEN: devuelve la ruta más rápida y su preferencia sigue siendo «CORTA»
    expect(resultado).toEqual(rutaRapida);
    expect(await preferenciaGuardada(ana.id)).toBe('CORTA');
    expect(preferencias).toBeDefined();
  });

  it('EV29.6 · en el primer uso sin predeterminado aplica el tipo inicial (RAPIDA)', async () => {
    // GIVEN: Ana nunca ha configurado un tipo de ruta por defecto (null)
    const { ana, token, solicitud } = await prepararEscenario();
    expect(await preferenciaGuardada(ana.id)).toBeNull();

    // WHEN: calcula una ruta sin elegir tipo
    const resultado = await rutas.calcularRutaSegunPreferencia(token, solicitud);

    // THEN: se aplica «RAPIDA» por defecto y en BD sigue sin preferencia fijada
    expect(resultado).toEqual(rutaRapida);
    expect(await preferenciaGuardada(ana.id)).toBeNull();
  });
});
