import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { BuscadorLugares } from './ports/buscador-lugares.js';
import type { Coordenadas, DatosLugar } from '../domain/lugar.js';
import { CoordinatesOutOfBoundsException } from '../domain/excepciones.js';

// Busca lugares sin darlos de alta: para el buscador de la web y para tocar el mapa
export class BusquedaLugaresService {
  constructor(
    private readonly sesion: SesionService,      // Solo usuarios con sesión (cada búsqueda gasta cuota de la API)
    private readonly buscador: BuscadorLugares,
  ) {}

  // Sugerencias para lo que va escribiendo el usuario; con menos de 3 letras no se busca
  async sugerencias(token: string, texto: string): Promise<DatosLugar[]> {
    await this.sesion.usuarioDeSesion(token);
    const limpio = (texto ?? '').trim();
    if (limpio.length < 3) {
      return [];
    }
    return this.buscador.sugerencias(limpio);
  }

  // Cómo se llama el sitio de unas coordenadas; si el buscador no lo sabe, las propias coordenadas
  async nombreDe(token: string, coordenadas: Coordenadas): Promise<DatosLugar> {
    await this.sesion.usuarioDeSesion(token);
    const { latitud, longitud } = coordenadas;
    if (!Number.isFinite(latitud) || !Number.isFinite(longitud) || Math.abs(latitud) > 90 || Math.abs(longitud) > 180) {
      throw new CoordinatesOutOfBoundsException();
    }
    const nombre = await this.buscador.nombreDe(coordenadas);
    return { nombre: nombre ?? `${latitud}, ${longitud}`, latitud, longitud };
  }
}
