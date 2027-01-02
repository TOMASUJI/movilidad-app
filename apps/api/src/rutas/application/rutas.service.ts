import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import type { RutaRepository } from './ports/ruta.repository.js';
import type { FabricaEstrategiaCoste } from './coste/fabrica-estrategia-coste.js';
import type { Coste } from '../domain/coste.js';

import type { VehiculoRepository } from '../../vehiculos/application/ports/vehiculo.repository.js';
import type { LugarRepository } from '../../lugares/application/ports/lugar.repository.js';
import type { Geocodificador } from '../../lugares/application/ports/geocodificador.js';
import type { Coordenadas } from '../../lugares/domain/lugar.js';

import type {
  DatosRuta,
  ModoTransporte,
  PuntoRuta,
  Ruta,
  RutaCalculada,
  RutaCandidata,
  RutaEcologicaCalculada,
  RutaEconomicaCalculada,
  SolicitudCosteRuta,
  SolicitudRuta,
  TipoRuta,
} from '../domain/ruta.js';

import {
  APIConnectionException,
  InvalidDestinationException,
  InvalidRouteTypeException,
  NoCaloriesAvailableException,
  NoSavedRoutesException,
  NoVehicleSelectedException,
  RouteAlreadyFavoriteException,
  RouteAlreadySavedException,
  RouteFavoriteLimitExceededException,
  RouteNotAvailableException,
  RouteNotCalculableException,
  RouteNotFoundException,
  RouteNotSavedException,
  RouteUnavailableException,
} from '../domain/excepciones.js';
import type { Vehiculo } from '../../vehiculos/domain/vehiculo.js';


const FACTOR_EMISION_GASOLINA_KG_L = 2.31;
const FACTOR_EMISION_DIESEL_KG_L = 2.68;
const FACTOR_EMISION_HIBRIDO_KG_L = 2.31;
export class RutasService {
  constructor(
    private readonly rutas: RutaRepository,
    private readonly sesion: SesionService,
    private readonly calculadorRutas: CalculadorRutas,
    private readonly fabricaEstrategiaCoste: FabricaEstrategiaCoste,
    private readonly vehiculos: VehiculoRepository, // HU16, HU20, HU21: el vehículo elegido es del usuario
    private readonly lugares: LugarRepository, // HU15: origen y destino son lugares guardados
    private readonly geocodificador: Geocodificador, // HU15: origen o destino como topónimo
  ) {}


  async calcularRuta(
    token: string,
    datos: SolicitudRuta,
  ): Promise<RutaCalculada> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const origen = await this.resolverPunto(usuario.id, datos.origen); // Lugar guardado → coordenadas
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    return this.calculadorRutas.calcular(origen, destino, datos.modo);
  }

  // Convierte un punto de la solicitud en las coordenadas que pide el calculador.
  // De momento solo lugares guardados del usuario (HU15); topónimos y coordenadas los añadirán las historias que los usen.
  private async resolverPunto(
    idUsuario: string,
    punto: PuntoRuta,
  ): Promise<Coordenadas> {
    // Un punto del mapa: se usa tal cual si son coordenadas válidas
    if (punto.tipo === 'coordenadas') {
      const { latitud, longitud } = punto;
      const valida =
        Number.isFinite(latitud) && Number.isFinite(longitud) && Math.abs(latitud) <= 90 && Math.abs(longitud) <= 180;
      if (!valida) {
        throw new InvalidDestinationException();
      }
      return { latitud, longitud };
    }

    // Un nombre ("Castelló de la Plana"): se busca con el geocodificador
    if (punto.tipo === 'toponimo') {
      const encontrado = await this.geocodificador.buscar(punto.toponimo);
      if (!encontrado) {
        throw new InvalidDestinationException();
      }
      return { latitud: encontrado.latitud, longitud: encontrado.longitud };
    }

    // Un lugar guardado del usuario

    const lugares = await this.lugares.listarDeUsuario(idUsuario);
    const lugar = lugares.find((l) => l.id === punto.idLugar);
    if (!lugar) {
      throw new InvalidDestinationException(); // No existe o no es del usuario: no se puede usar como punto
    }

    return { latitud: lugar.latitud, longitud: lugar.longitud };
  }

  // HU18 · La ruta más rápida entre dos puntos
  async calcularRutaRapida(
    token: string,
    datos: SolicitudRuta,
  ): Promise<RutaCalculada> {
    return this.mejorRutaPosible(token, datos, (ruta) => ruta.duracionMinutos);
  }

  // HU19 · La ruta más corta entre dos puntos
  async calcularRutaCorta(
    token: string,
    datos: SolicitudRuta,
  ): Promise<RutaCalculada> {
    return this.mejorRutaPosible(token, datos, (ruta) => ruta.distanciaKm);
  }

  // Lo común a las rutas "más…": pide las rutas posibles y se queda con la de menor valor según el criterio
  private async mejorRutaPosible(
    token: string,
    datos: SolicitudRuta,
    criterio: (ruta: RutaCalculada) => number,
  ): Promise<RutaCalculada> {
    const usuario = await this.sesion.usuarioDeSesion(token); // El portero

    const origen = await this.resolverPunto(usuario.id, datos.origen); // Lugar guardado → coordenadas
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    const posibles = await this.calculadorRutas.calcularAlternativas(
      origen,
      destino,
      datos.modo,
    );
    return posibles.reduce((mejor, ruta) =>
      criterio(ruta) < criterio(mejor) ? ruta : mejor,
    );
  }

  // HU16 · Coste en euros.
  async calcularCoste( token: string, solicitud: SolicitudCosteRuta, idVehiculo: string | null,): Promise<Coste> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    if (solicitud.modo !== 'COCHE' || idVehiculo === null) {
      throw new NoVehicleSelectedException();
    }

    const vehiculo = await this.vehiculos.buscarPorId(idVehiculo);
    if (vehiculo === null || vehiculo.idUsuario !== usuario.id) {
      throw new NoVehicleSelectedException();
    }

    const estrategia = this.fabricaEstrategiaCoste.crear('COCHE', vehiculo);
    return estrategia.calcular(solicitud);
  }

  // HU17 · Calorías (a pie y bici).
  async calcularCalorias(token: string, datosRutaCalculada: SolicitudCosteRuta): Promise<Coste> {
    await this.sesion.usuarioDeSesion(token);
    if (datosRutaCalculada.modo === 'COCHE') throw new NoCaloriesAvailableException();

    if (datosRutaCalculada.distanciaKm === 0 && datosRutaCalculada.duracionMinutos === 0) throw new RouteUnavailableException();

    return this.fabricaEstrategiaCoste.crear(datosRutaCalculada.modo).calcular(datosRutaCalculada);
  }

  async guardarRuta(token: string, datos: DatosRuta): Promise<Ruta> {
    const usuario = await this.sesion.usuarioDeSesion(token);

    if (!datos || !datos.trayecto) {
      throw new RouteNotAvailableException();
    }

    const duplicada = await this.rutas.buscarDuplicada(usuario.id, datos);

    if (duplicada) {
      throw new RouteAlreadySavedException();
    }

    return this.rutas.guardar(usuario.id, datos);
  }

    // HU21 · Calcular la ruta más ecológica entre dos puntos.
  async calcularRutaEcologica(token: string, datos: SolicitudRuta, idVehiculo?: string ): Promise<RutaEcologicaCalculada> {

    const usuario = await this.sesion.usuarioDeSesion(token);

    const modosValidos: ModoTransporte[] = ['COCHE', 'A_PIE', 'BICICLETA'];
    if (!datos || !modosValidos.includes(datos.modo)) {
      throw new RouteNotCalculableException();
    }

    // 3. Si el método es COCHE, exigir vehículo válido del usuario
    let vehiculoSeleccionado: Vehiculo | undefined;
    if (datos.modo === 'COCHE') {
            // HU28: si no se elige vehículo, se usa el vehículo por defecto del usuario
      const idElegido = idVehiculo?.trim() ? idVehiculo : usuario.idVehiculoDefecto;
      if (!idElegido) {
        throw new NoVehicleSelectedException();
      }
      const vehiculosUsuario = await this.vehiculos.listarDeUsuario(usuario.id);
      vehiculoSeleccionado = vehiculosUsuario.find((v) => v.id === idElegido);
      if (!vehiculoSeleccionado) {
        throw new NoVehicleSelectedException();
      }
    }

    // 4. Resolver y validar origen y destino
    const origen = await this.resolverPunto(usuario.id, datos.origen);
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    // 5. Obtener rutas candidatas de la API
    const candidatas: RutaCandidata[] = await this.calculadorRutas.calcularAlternativas(origen, destino, datos.modo);

    if (!candidatas || candidatas.length === 0) {
      throw new RouteNotCalculableException();
    }

    // 6. Evaluar emisiones y elegir la de menor impacto (desempate: menor duración)
    const evaluadas: RutaEcologicaCalculada[] = candidatas.map((ruta) => ({
      distanciaKm: ruta.distanciaKm,
      duracionMinutos: ruta.duracionMinutos,
      trayecto: ruta.trayecto,
      modo: datos.modo,
      emisionesKgCO2: this.calcularEmisionesKgCO2(ruta, datos.modo, vehiculoSeleccionado),
      unidadEmisiones: 'kg CO2',
    }));

    evaluadas.sort((a, b) => {
      const diffEmisiones = a.emisionesKgCO2 - b.emisionesKgCO2;
      if (Math.abs(diffEmisiones) > 1e-6) {
        return diffEmisiones;
      }
      if (a.duracionMinutos !== b.duracionMinutos) {
        return a.duracionMinutos - b.duracionMinutos;
      }
      return a.distanciaKm - b.distanciaKm;
    });

    return evaluadas[0];
  }

  private calcularEmisionesKgCO2( ruta: RutaCandidata, modo: ModoTransporte, vehiculo?: Vehiculo ): number {
    // A pie o en bicicleta el impacto directo es nulo
    if (modo === 'A_PIE' || modo === 'BICICLETA') {
      return 0;
    }

    if (typeof ruta.emisionesKgCO2 === 'number' && Number.isFinite(ruta.emisionesKgCO2)) {
      return Number(ruta.emisionesKgCO2.toFixed(3));
    }

    if (!vehiculo || vehiculo.tipoMotor === 'ELECTRICO') {
      return 0;
    }

    const litros = (ruta.distanciaKm * vehiculo.consumo) / 100;
    const factor =
      vehiculo.tipoMotor === 'DIESEL'
        ? FACTOR_EMISION_DIESEL_KG_L
        : vehiculo.tipoMotor === 'HIBRIDO'
          ? FACTOR_EMISION_HIBRIDO_KG_L
          : FACTOR_EMISION_GASOLINA_KG_L;

    return Number((litros * factor).toFixed(3));
  }

  async listarRutasUsuario(token: string): Promise<Ruta[]> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const rutas = await this.rutas.listarPorUsuario(usuario.id);

    if (rutas.length === 0) {
      throw new NoSavedRoutesException();
    }

    return rutas;
  }

  async eliminarRuta(token: string, idRuta: string): Promise<void> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const ruta = await this.rutas.buscarPorId(usuario.id, idRuta);

    if (!ruta) {
      throw new RouteNotFoundException();
    }

    await this.rutas.eliminarRuta(usuario.id, idRuta);
  }

   async marcarFavorito(token: string, idRuta: string): Promise<Ruta> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const ruta = await this.rutas.buscarPorId(usuario.id, idRuta);

    if (!ruta) {
      throw new RouteNotSavedException();
    }
    if (ruta.favorito) {
      throw new RouteAlreadyFavoriteException();
    }

    const rutasUsuario = await this.rutas.listarPorUsuario(usuario.id);
    const totalFavoritas = rutasUsuario.filter((ruta) => ruta.favorito).length;

    if (totalFavoritas >= 5) {
      throw new RouteFavoriteLimitExceededException();
    }

    await this.rutas.actualizarFavorito(usuario.id, ruta.id, true);

    return {
      ...ruta,
      favorito: true,
    };
  }

  async desmarcarFavorito(token: string, idRuta: string): Promise<Ruta> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const ruta = await this.rutas.buscarPorId(usuario.id, idRuta);

    if (!ruta) {
      throw new RouteNotSavedException();
    }

    await this.rutas.actualizarFavorito(usuario.id, ruta.id, false);

    return {
      ...ruta,
      favorito: false,
    };
  }

  // HU20 · Ruta más económica entre dos puntos (consumo).
  // Criterio de desempate en costeTotal: menor duracionMinutos y, si persiste, menor distanciaKm.
  async calcularRutaEconomica(token: string, datos: SolicitudRuta, idVehiculo?: string,): Promise<RutaEconomicaCalculada> {
    const usuario = await this.sesion.usuarioDeSesion(token);

    // 2. El cálculo económico con combustible/electricidad solo aplica a coche (EI20.5)
    if (datos.modo !== 'COCHE') {
      throw new RouteNotCalculableException();
    }

    // 3. Validar que el usuario tiene vehículos registrados y uno válido seleccionado (EI20.2 y EI20.1)
    if (!idVehiculo) {
      throw new NoVehicleSelectedException();
    }
    const vehiculosUsuario = await this.vehiculos.listarDeUsuario(usuario.id);
    const vehiculo = vehiculosUsuario.find((v) => v.id === idVehiculo);
    if (!vehiculo) {
      throw new NoVehicleSelectedException();
    }

    // 4. Resolver coordenadas de origen y destino (EI20.4)
    const origen = await this.resolverPunto(usuario.id, datos.origen);
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    // 5. Obtener rutas candidatas de la API externa (EI20.3 y EI20.6)
    let candidatas: RutaCandidata[];
    try {
      candidatas = await this.calculadorRutas.calcularAlternativas(origen, destino, datos.modo);
    } catch (error) {
      if (error instanceof RouteNotCalculableException || error instanceof APIConnectionException) {
        throw error;
      }
      throw new APIConnectionException();
    }

    if (candidatas.length === 0) {
      throw new RouteNotCalculableException();
    }

    // 6. Calcular coste total (energía) de cada alternativa y elegir la más barata (EV20.1-EV20.6)
    const estrategia = this.fabricaEstrategiaCoste.crear(datos.modo, vehiculo);
    const evaluadas: RutaEconomicaCalculada[] = [];

    for (const candidata of candidatas) {
      const coste = await estrategia.calcular({
        distanciaKm: candidata.distanciaKm,
        duracionMinutos: candidata.duracionMinutos,
        modo: datos.modo,
      });

      evaluadas.push({
        distanciaKm: candidata.distanciaKm,
        duracionMinutos: candidata.duracionMinutos,
        trayecto: candidata.trayecto,
        costeEnergia: Number(coste.valor.toFixed(2)),
        tipoCoste: coste.tipo === 'ELECTRICIDAD' ? 'ELECTRICIDAD' : 'COMBUSTIBLE',
      });
    }

    evaluadas.sort((a, b) => {
      if (a.costeEnergia !== b.costeEnergia) return a.costeEnergia - b.costeEnergia;
      if (a.duracionMinutos !== b.duracionMinutos) return a.duracionMinutos - b.duracionMinutos;
      return a.distanciaKm - b.distanciaKm;
    });

    return evaluadas[0]!;
  }

  // HU29 · Calcula una ruta aplicando el tipo indicado o el tipo por defecto del usuario (RAPIDA si es null)
  async calcularRutaSegunPreferencia(token: string, datos: SolicitudRuta, tipo?: TipoRuta, idVehiculo?: string): Promise<RutaCalculada> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const tipoEfectivo = tipo ?? usuario.tipoRutaDefecto ?? 'RAPIDA';

    switch (tipoEfectivo) {
      case 'RAPIDA':
        return this.calcularRutaRapida(token, datos);
      case 'CORTA':
        return this.calcularRutaCorta(token, datos);
      case 'ECONOMICA':
  return this.calcularRutaEconomica(token, datos, idVehiculo ?? usuario.idVehiculoDefecto ?? undefined);
      case 'ECOLOGICA':
        return this.calcularRutaEcologica(token, datos, idVehiculo);
      default:
        throw new InvalidRouteTypeException();
    }
  }
}
