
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

export class RutasService {
  constructor(
    private readonly rutas: RutaRepository,
    private readonly sesion: SesionService,
    private readonly calculadorRutas: CalculadorRutas,
    private readonly fabricaEstrategiaCoste: FabricaEstrategiaCoste,
    private readonly vehiculos?: VehiculoRepository,
    private readonly lugares?: LugarRepository,
    private readonly geocodificador?: Geocodificador,
  ) {}

  async calcularRuta(token: string, datos: SolicitudRuta): Promise<RutaCalculada> {
    throw new Error('No implementado (HU15)');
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
    throw new Error('No implementado (HU21)');
  }

  private calcularEmisionesKgCO2( ruta: RutaCandidata, modo: ModoTransporte, vehiculo?: Vehiculo ): number {
    throw new Error('No implementado (HU21)');
  }

  private async resolverPunto(idUsuario: string, punto?: PuntoRuta): Promise<Coordenadas> {
    throw new Error('No implementado (HU21)');
  }

  async listarRutasUsuario(token: string): Promise<Ruta[]> {
    throw new Error('No implementado (HU23)');
  }

  async eliminarRuta(token: string, idRuta: string): Promise<void> {
    throw new Error('No implementado (HU24)');
  }
}
