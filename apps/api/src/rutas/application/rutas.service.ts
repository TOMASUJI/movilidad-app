import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import type { RutaRepository } from './ports/ruta.repository.js';
import type { FabricaEstrategiaCoste } from './coste/fabrica-estrategia-coste.js';
import type { Coste } from '../domain/coste.js';
import type {
  DatosRuta,
  PuntoRuta,
  Ruta,
  RutaCalculada,
  SolicitudCosteRuta,
  SolicitudRuta,
} from '../domain/ruta.js';
import type { VehiculoRepository } from '../../vehiculos/application/ports/vehiculo.repository.js';
import type { LugarRepository } from '../../lugares/application/ports/lugar.repository.js';
import type { Geocodificador } from '../../lugares/application/ports/geocodificador.js';
import type { Coordenadas } from '../../lugares/domain/lugar.js';
import {
  NoVehicleSelectedException,
  InvalidDestinationException,
  RouteAlreadySavedException,
  RouteNotAvailableException,
  NoSavedRoutesException,
  NoCaloriesAvailableException,
  RouteUnavailableException,
  RouteNotFoundException,
  RouteNotSavedException,
  RouteAlreadyFavoriteException,
  RouteFavoriteLimitExceededException,
} from '../domain/excepciones.js';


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
    if (punto.tipo !== 'lugar') {
      throw new Error('No implementado: topónimos y coordenadas');
    }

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

  // HU27: marca una ruta guardada del usuario como favorita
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
}
