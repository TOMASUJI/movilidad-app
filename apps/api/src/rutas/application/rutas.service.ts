
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import type { RutaRepository } from './ports/ruta.repository.js';
import type { FabricaEstrategiaCoste } from './coste/fabrica-estrategia-coste.js';
import type { Coste } from '../domain/coste.js';
import type { DatosRuta, ModoTransporte, PuntoRuta, Ruta, RutaCalculada, RutaCandidata, RutaEcologicaCalculada, SolicitudRuta } from '../domain/ruta.js';
import { Geocodificador } from '../../lugares/application/ports/geocodificador.js';
import { LugarRepository } from '../../lugares/application/ports/lugar.repository.js';
import { VehiculoRepository } from '../../vehiculos/application/ports/vehiculo.repository.js';
import { Vehiculo } from '../../vehiculos/domain/vehiculo.js';
import { Coordenadas } from '../../lugares/domain/lugar.js';
import { InvalidDestinationException, NoVehicleSelectedException, RouteNotCalculableException } from '../domain/excepciones.js';

const FACTOR_EMISION_GASOLINA_KG_L = 2.31;
const FACTOR_EMISION_DIESEL_KG_L = 2.68;
const FACTOR_EMISION_HIBRIDO_KG_L = 2.31;
export class RutasService {
  constructor(
    private readonly rutas: RutaRepository,
    private readonly sesion: SesionService,
    private readonly calculadorRutas: CalculadorRutas,
    private readonly fabricaEstrategiaCoste: FabricaEstrategiaCoste,
    private readonly vehiculos: VehiculoRepository,      // HU16, HU20, HU21: el vehículo elegido es del usuario
    private readonly lugares: LugarRepository,           // HU15: origen y destino son lugares guardados
    private readonly geocodificador: Geocodificador,     // HU15: origen o destino como topónimo
  ) {}


  async calcularRuta(token: string, datos: SolicitudRuta): Promise<RutaCalculada> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const origen = await this.resolverPunto(usuario.id, datos.origen);    // Lugar guardado → coordenadas
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    return this.calculadorRutas.calcular(origen, destino, datos.modo);
  }

  // Convierte un punto de la solicitud en las coordenadas que pide el calculador.
  // De momento solo lugares guardados del usuario (HU15); topónimos y coordenadas los añadirán las historias que los usen.
  private async resolverPunto(idUsuario: string, punto: PuntoRuta): Promise<Coordenadas> {
    if (punto.tipo !== 'lugar') {
      throw new Error('No implementado: topónimos y coordenadas');
    }

    const lugares = await this.lugares.listarDeUsuario(idUsuario);
    const lugar = lugares.find((l) => l.id === punto.idLugar);
    if (!lugar) {
      throw new InvalidDestinationException();     // No existe o no es del usuario: no se puede usar como punto
    }

    return { latitud: lugar.latitud, longitud: lugar.longitud };
  }

    // HU18 · La ruta más rápida entre dos puntos
  async calcularRutaRapida(token: string, datos: SolicitudRuta): Promise<RutaCalculada> {
    return this.mejorRutaPosible(token, datos, (ruta) => ruta.duracionMinutos);
  }

  // HU19 · La ruta más corta entre dos puntos
  async calcularRutaCorta(token: string, datos: SolicitudRuta): Promise<RutaCalculada> {
    return this.mejorRutaPosible(token, datos, (ruta) => ruta.distanciaKm);
  }

  // Lo común a las rutas "más…": pide las rutas posibles y se queda con la de menor valor según el criterio
  private async mejorRutaPosible(
    token: string,
    datos: SolicitudRuta,
    criterio: (ruta: RutaCalculada) => number,
  ): Promise<RutaCalculada> {
    const usuario = await this.sesion.usuarioDeSesion(token);           // El portero

    const origen = await this.resolverPunto(usuario.id, datos.origen);    // Lugar guardado → coordenadas
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    const posibles = await this.calculadorRutas.calcularAlternativas(origen, destino, datos.modo);
    return posibles.reduce((mejor, ruta) => (criterio(ruta) < criterio(mejor) ? ruta : mejor));
  }

  // HU16 · Coste en euros.
  async calcularCoste(token: string, datosRutaCalculada: RutaCalculada): Promise<Coste> {
    throw new Error('No implementado (HU16)');
  }

  // HU17 · Calorías (a pie y bici).
  async calcularCalorias(token: string, datosRutaCalculada: RutaCalculada): Promise<Coste> {
    throw new Error('No implementado (HU17)');
  }

  async guardarRuta(token: string, datos: DatosRuta): Promise<Ruta> {
    throw new Error('No implementado (HU22)');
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
      if (!idVehiculo?.trim() || !this.vehiculos) {
        throw new NoVehicleSelectedException();
      }
      const vehiculosUsuario = await this.vehiculos.listarDeUsuario(usuario.id);
      vehiculoSeleccionado = vehiculosUsuario.find((v) => v.id === idVehiculo);
      if (!vehiculoSeleccionado) {
        throw new NoVehicleSelectedException();
      }
    }

    // 4. Resolver y validar origen y destino
    const origen = await this.resolverPunto(usuario.id, datos.origen);
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    // 5. Obtener rutas candidatas de la API
    const candidatas: RutaCandidata[] = this.calculadorRutas.calcularAlternativas
      ? await this.calculadorRutas.calcularAlternativas(origen, destino, datos.modo)
      : [await this.calculadorRutas.calcular(origen, destino, datos.modo)];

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

  private async resolverPunto(idUsuario: string, punto?: PuntoRuta): Promise<Coordenadas> {
    if (!punto) {
      throw new InvalidDestinationException();
    }

    if (punto.tipo === 'coordenadas') {
      const { latitud, longitud } = punto;
      if (
        typeof latitud !== 'number' ||
        !Number.isFinite(latitud) ||
        typeof longitud !== 'number' ||
        !Number.isFinite(longitud) ||
        latitud < -90 ||
        latitud > 90 ||
        longitud < -180 ||
        longitud > 180
      ) {
        throw new InvalidDestinationException();
      }
      return { latitud, longitud };
    }

    if (punto.tipo === 'lugar') {
      if (!punto.idLugar?.trim() || !this.lugares) {
        throw new InvalidDestinationException();
      }
      const lugaresUsuario = await this.lugares.listarDeUsuario(idUsuario);
      const lugar = lugaresUsuario.find((l) => l.id === punto.idLugar);
      if (!lugar) {
        throw new InvalidDestinationException();
      }
      return { latitud: lugar.latitud, longitud: lugar.longitud };
    }

    if (punto.tipo === 'toponimo') {
      if (!punto.toponimo?.trim() || !this.geocodificador) {
        throw new InvalidDestinationException();
      }
      const lugar = await this.geocodificador.buscar(punto.toponimo.trim());
      if (!lugar) {
        throw new InvalidDestinationException();
      }
      return { latitud: lugar.latitud, longitud: lugar.longitud };
    }

    throw new InvalidDestinationException();
  }

  async listarRutasUsuario(token: string): Promise<Ruta[]> {
    throw new Error('No implementado (HU23)');
  }

  async eliminarRuta(token: string, idRuta: string): Promise<void> {
    throw new Error('No implementado (HU24)');
  }
}
