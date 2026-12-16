
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import type { RutaRepository } from './ports/ruta.repository.js';
import type { FabricaEstrategiaCoste } from './coste/fabrica-estrategia-coste.js';
import type { Coste } from '../domain/coste.js';
import type { DatosRuta, PuntoRuta, Ruta, RutaCalculada, SolicitudRuta } from '../domain/ruta.js';
import type { VehiculoRepository } from '../../vehiculos/application/ports/vehiculo.repository.js';
import type { LugarRepository } from '../../lugares/application/ports/lugar.repository.js';
import type { Geocodificador } from '../../lugares/application/ports/geocodificador.js';
import type { Coordenadas } from '../../lugares/domain/lugar.js';
import { InvalidDestinationException } from '../domain/excepciones.js';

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
    const usuario = await this.sesion.usuarioDeSesion(token);           // El portero

    const origen = await this.resolverPunto(usuario.id, datos.origen);    // Lugar guardado → coordenadas
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    const posibles = await this.calculadorRutas.calcularAlternativas(origen, destino, datos.modo);
    return posibles.reduce((masRapida, ruta) => (ruta.duracionMinutos < masRapida.duracionMinutos ? ruta : masRapida));
  }

  // HU19 · La ruta más corta entre dos puntos
  async calcularRutaCorta(token: string, datos: SolicitudRuta): Promise<RutaCalculada> {
    const usuario = await this.sesion.usuarioDeSesion(token);           // El portero

    const origen = await this.resolverPunto(usuario.id, datos.origen);    // Lugar guardado → coordenadas
    const destino = await this.resolverPunto(usuario.id, datos.destino);

    const posibles = await this.calculadorRutas.calcularAlternativas(origen, destino, datos.modo);
    return posibles.reduce((masCorta, ruta) => (ruta.distanciaKm < masCorta.distanciaKm ? ruta : masCorta));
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

  async listarRutasUsuario(token: string): Promise<Ruta[]> {
    throw new Error('No implementado (HU23)');
  }

  async eliminarRuta(token: string, idRuta: string): Promise<void> {
    throw new Error('No implementado (HU24)');
  }
}
