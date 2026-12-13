
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import type { RutaRepository } from './ports/ruta.repository.js';
import type { FabricaEstrategiaCoste } from './coste/fabrica-estrategia-coste.js';
import type { Coste } from '../domain/coste.js';
import type { DatosRuta, Ruta, RutaCalculada, SolicitudCosteRuta, SolicitudRuta } from '../domain/ruta.js';
import { NoCaloriesAvailableException, RouteUnavailableException } from '../domain/excepciones.js';

export class RutasService {
  constructor(
    private readonly rutas: RutaRepository,
    private readonly sesion: SesionService,
    private readonly calculadorRutas: CalculadorRutas,
    private readonly fabricaEstrategiaCoste: FabricaEstrategiaCoste,
  ) {}

  async calcularRuta(token: string, datos: SolicitudRuta): Promise<RutaCalculada> {
    throw new Error('No implementado (HU15)');
  }

  // HU16 · Coste en euros.
  async calcularCoste(token: string, datosRutaCalculada: SolicitudCosteRuta): Promise<Coste> {
    throw new Error('No implementado (HU16)');
  }

  // HU17 · Calorías (a pie y bici).
  async calcularCalorias(token: string, datosRutaCalculada: SolicitudCosteRuta): Promise<Coste> {
    await this.sesion.usuarioDeSesion(token);
    if (datosRutaCalculada.modo === 'COCHE') throw new NoCaloriesAvailableException();

    if (datosRutaCalculada.distanciaKm === 0 && datosRutaCalculada.duracionMinutos === 0) throw new RouteUnavailableException();

    return this.fabricaEstrategiaCoste.crear(datosRutaCalculada.modo).calcular(datosRutaCalculada);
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
