// Prueba de aceptación de la HU29 · Tipo de ruta por defecto
// Usa openrouteservice de verdad (EV29.1): necesita ORS_API_KEY y ORS_BASE_URL en el .env

// ###### BLOQUE 1 ###### Imports
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prepararBaseDatosPruebas, type BaseDatosPruebas } from '../support/base-datos-pruebas.js';
import { crearLugar, crearSesion, crearUsuario, crearVehiculo, vaciarBaseDatos } from '../support/datos-pruebas.js';
import { preciosCombustibleNoUsados, preciosElectricidadNoUsados } from '../support/precios-no-usados.js';
import { PreferenciasService } from '../../src/preferencias/application/preferencias.service.js';
import { RutasService } from '../../src/rutas/application/rutas.service.js';
import { PrismaRutaRepository } from '../../src/rutas/infrastructure/prisma-ruta.repository.js';
import { OrsCalculadorRutas } from '../../src/rutas/infrastructure/ors-calculador-rutas.js';
import { FabricaEstrategiaCoste } from '../../src/rutas/application/coste/fabrica-estrategia-coste.js';
import { PrismaVehiculoRepository } from '../../src/vehiculos/infrastructure/prisma-vehiculo.repository.js';
import { PrismaLugarRepository } from '../../src/lugares/infrastructure/prisma-lugar.repository.js';
import type { Geocodificador } from '../../src/lugares/application/ports/geocodificador.js';
import type { TipoRuta } from '../../src/rutas/domain/ruta.js';
import { InvalidRouteTypeException, NoVehicleSelectedException } from '../../src/rutas/domain/excepciones.js';
import { SesionService } from '../../src/usuarios/application/sesion.service.js';
import { PrismaUsuarioRepository } from '../../src/usuarios/infrastructure/prisma-usuario.repository.js';
import { PrismaSesionRepository } from '../../src/usuarios/infrastructure/prisma-sesion.repository.js';
import { Argon2Cifrador } from '../../src/usuarios/infrastructure/argon2-cifrador.js';
import { NotLoggedInUserException } from '../../src/usuarios/domain/excepciones.js';
import { MemoriaRegistroProcesos } from '../../src/procesos/infrastructure/memoria-registro-procesos.js';

describe('HU29 · Tipo de ruta por defecto', () => {
  // ###### BLOQUE 2 ###### Preparación
  let bd: BaseDatosPruebas;
  let preferencias: PreferenciasService;
  let rutas: RutasService;

  const geocodificadorQueNoSeUsa: Geocodificador = { buscar: async () => null };

  const ors = new OrsCalculadorRutas({
    apiKey: process.env['ORS_API_KEY'] ?? '',
    baseUrl: process.env['ORS_BASE_URL'] ?? 'https://api.openrouteservice.org',
  });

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
      ors,
      new FabricaEstrategiaCoste(preciosCombustibleNoUsados, preciosElectricidadNoUsados),
      repositorioVehiculos,
      new PrismaLugarRepository(bd.prisma),
      geocodificadorQueNoSeUsa,
    );
  });

  afterAll(() => bd.cerrar());

  // ###### BLOQUE 3 ###### Ayuda y datos de ejemplo
  const yaris = {
    matricula: '1234QWR',
    marca: 'Toyota',
    modelo: 'Yaris',
    motor: '1,5 L híbrido',
    tipoMotor: 'HIBRIDO' as const,
    consumo: 6.0,
  };
  const casa = { nombre: 'Cuatro Caminos', alias: 'Casa', latitud: 40.4469, longitud: -3.7037 };
  const trabajo = { nombre: 'Nuevos Ministerios', alias: 'Trabajo', latitud: 40.4466, longitud: -3.6919 };

  async function anaConSesion() {
    const ana = await crearUsuario(bd.prisma, { correo: 'ana@gmail.com' });
    const token = await crearSesion(bd.prisma, ana.id);
    return { ana, token };
  }

  const preferenciaGuardada = async (idUsuario: string) =>
    (await bd.prisma.usuario.findUnique({ where: { id: idUsuario } }))?.tipoRutaDefecto;

  const comoTipoRuta = (valor: unknown): TipoRuta => valor as TipoRuta;

  // ###### BLOQUE 4 ###### Escenarios válidos
  it('EV29.1 · guarda «Más rápida» como tipo por defecto y lo usa en el cálculo de rutas', async () => {
    // GIVEN: Ana con sesión y sus lugares Casa y Trabajo
    const { ana, token } = await anaConSesion();
    const lugarCasa = await crearLugar(bd.prisma, ana.id, casa);
    const lugarTrabajo = await crearLugar(bd.prisma, ana.id, trabajo);

    // WHEN: selecciona «Más rápida» como tipo de ruta por defecto
    await preferencias.establecerTipoRutaPorDefecto(token, 'RAPIDA');

    // THEN: queda guardado en su usuario y puede calcular una ruta sin indicar el tipo
    expect(await preferenciaGuardada(ana.id)).toBe('RAPIDA');
    const ruta = await rutas.calcularRutaSegunPreferencia(token, {
      origen: { tipo: 'lugar', idLugar: lugarCasa.id },
      destino: { tipo: 'lugar', idLugar: lugarTrabajo.id },
      modo: 'COCHE',
    });
    expect(ruta.distanciaKm).toBeGreaterThan(0);
    expect(ruta.duracionMinutos).toBeGreaterThan(0);
    expect(ruta.trayecto.type).toBe('LineString');
  });

  it.each<TipoRuta>(['CORTA', 'ECONOMICA', 'ECOLOGICA'])(
    'EV29.2 · guarda %s como tipo de ruta por defecto',
    async (tipo) => {
      // GIVEN: Ana con sesión y un vehículo por defecto (requisito para «ECONOMICA»)
      const { ana, token } = await anaConSesion();
      const vehiculoYaris = await crearVehiculo(bd.prisma, ana.id, yaris);
      await bd.prisma.usuario.update({
        where: { id: ana.id },
        data: { idVehiculoDefecto: vehiculoYaris.id },
      });

      // WHEN: establece ese tipo como predeterminado
      await preferencias.establecerTipoRutaPorDefecto(token, tipo);

      // THEN: queda persistido en la base de datos
      expect(await preferenciaGuardada(ana.id)).toBe(tipo);
    },
  );

  it('EV29.3 · al cambiar el tipo por defecto, solo queda guardado el nuevo', async () => {
    // GIVEN: Ana tiene «RAPIDA» como tipo por defecto
    const { ana, token } = await anaConSesion();
    await bd.prisma.usuario.update({
      where: { id: ana.id },
      data: { tipoRutaDefecto: 'RAPIDA' },
    });

    // WHEN: lo cambia a «CORTA»
    await preferencias.establecerTipoRutaPorDefecto(token, 'CORTA');

    // THEN: el único tipo guardado es «CORTA»
    expect(await preferenciaGuardada(ana.id)).toBe('CORTA');
  });

  // ###### BLOQUE 5 ###### Escenarios inválidos
  it('EI29.1 · rechaza «Menos inclinada» con InvalidRouteTypeException', async () => {
    // GIVEN: Ana con sesión y sin tipo por defecto
    const { ana, token } = await anaConSesion();

    // WHEN + THEN: lanza InvalidRouteTypeException y no guarda nada
    await expect(
      preferencias.establecerTipoRutaPorDefecto(token, comoTipoRuta('Menos inclinada')),
    ).rejects.toThrow(InvalidRouteTypeException);
    expect(await preferenciaGuardada(ana.id)).toBeNull();
  });

  it.each([
    { caso: 'vacío', valor: '' },
    { caso: 'solo espacios', valor: '   ' },
  ])('EI29.2 · rechaza un tipo de ruta $caso con InvalidRouteTypeException', async ({ valor }) => {
    // GIVEN: Ana con sesión y «RAPIDA» ya guardado
    const { ana, token } = await anaConSesion();
    await bd.prisma.usuario.update({
      where: { id: ana.id },
      data: { tipoRutaDefecto: 'RAPIDA' },
    });

    // WHEN + THEN: lanza InvalidRouteTypeException y conserva la configuración previa
    await expect(
      preferencias.establecerTipoRutaPorDefecto(token, comoTipoRuta(valor)),
    ).rejects.toThrow(InvalidRouteTypeException);
    expect(await preferenciaGuardada(ana.id)).toBe('RAPIDA');
  });

  it('EI29.3 · rechaza «Más económica» sin vehículo seleccionado', async () => {
    // GIVEN: Ana con sesión y sin vehículo por defecto
    const { ana, token } = await anaConSesion();

    // WHEN + THEN: bloquea el guardado con NoVehicleSelectedException
    await expect(
      preferencias.establecerTipoRutaPorDefecto(token, 'ECONOMICA'),
    ).rejects.toThrow(NoVehicleSelectedException);
    expect(await preferenciaGuardada(ana.id)).toBeNull();
  });

  it('EI29.4 · sin sesión iniciada, NotLoggedInUserException', async () => {
    // GIVEN: Ana existe, pero el token no pertenece a ninguna sesión
    const { ana } = await anaConSesion();

    // WHEN + THEN: rechaza el cambio sin tocar la base de datos
    await expect(
      preferencias.establecerTipoRutaPorDefecto('token-que-no-existe', 'RAPIDA'),
    ).rejects.toThrow(NotLoggedInUserException);
    expect(await preferenciaGuardada(ana.id)).toBeNull();
  });
});
