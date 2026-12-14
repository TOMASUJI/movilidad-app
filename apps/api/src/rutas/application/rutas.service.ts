
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import type { RutaRepository } from './ports/ruta.repository.js';
import type { FabricaEstrategiaCoste } from './coste/fabrica-estrategia-coste.js';
import type { Coste } from '../domain/coste.js';
import type { DatosRuta, Ruta, RutaCalculada, SolicitudRuta } from '../domain/ruta.js';
import { RouteAlreadySavedException, RouteNotAvailableException } from '../domain/excepciones.js';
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
  async calcularCoste(token: string, datosRutaCalculada: RutaCalculada): Promise<Coste> {
    throw new Error('No implementado (HU16)');
  }

  // HU17 · Calorías (a pie y bici).
  async calcularCalorias(token: string, datosRutaCalculada: RutaCalculada): Promise<Coste> {
    throw new Error('No implementado (HU17)');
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
    throw new Error('No implementado (HU23)');
  }

  async eliminarRuta(token: string, idRuta: string): Promise<void> {
    throw new Error('No implementado (HU24)');
  }
}
