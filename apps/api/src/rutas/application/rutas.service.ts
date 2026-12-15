
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import type { RutaRepository } from './ports/ruta.repository.js';
import type { FabricaEstrategiaCoste } from './coste/fabrica-estrategia-coste.js';
import type { Coste } from '../domain/coste.js';
import type { DatosRuta, Ruta, RutaCalculada, SolicitudRuta } from '../domain/ruta.js';
import { NoVehicleSelectedException } from '../domain/excepciones.js';
import type { VehiculoRepository } from '../../vehiculos/application/ports/vehiculo.repository.js';
import { LugarRepository } from '../../lugares/application/ports/lugar.repository.js';
import { Geocodificador } from '../../lugares/application/ports/geocodificador.js';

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
    throw new Error('No implementado (HU15)');
  }

  // HU16 · Coste en euros.
  async calcularCoste(token: string, datosRutaCalculada: RutaCalculada, idVehiculo: string | null): Promise<Coste> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    if (('modo' in datosRutaCalculada && datosRutaCalculada.modo !== 'COCHE') || idVehiculo === null) {
      throw new NoVehicleSelectedException();
    }

    const vehiculo = await this.vehiculos.buscarPorId(idVehiculo);
    if (vehiculo === null || vehiculo.idUsuario !== usuario.id) {
      throw new NoVehicleSelectedException();
    }

    const estrategia = this.fabricaEstrategiaCoste.crear('COCHE', vehiculo);
    return estrategia.calcular({
      distanciaKm: datosRutaCalculada.distanciaKm,
      duracionMinutos: datosRutaCalculada.duracionMinutos,
      modo: 'COCHE',
    });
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
