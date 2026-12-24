// Mismo tipo de archivo que ruta.repository.ts
// Interfaz que dice qué necesita la app ("calcúlame una ruta")

//###### BLOQUE 1 ######
// imports e interfaz
import type { Coordenadas } from '../../../lugares/domain/lugar.js';
import type { ModoTransporte, RutaCalculada, RutaCandidata } from '../../domain/ruta.js';

export interface CalculadorRutas {
  calcular(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): Promise<RutaCalculada>;

  // HU18-HU21: varias rutas posibles entre los dos puntos, para que el servicio elija según su criterio
  calcularAlternativas(origen: Coordenadas, destino: Coordenadas, modo: ModoTransporte): Promise<RutaCalculada[]>;
}



//###### BLOQUE 2 ######
// La llave para Nest
export const CALCULADOR_RUTAS = Symbol('CALCULADOR_RUTAS');

// Un solo método calcular que recibe dos coordenadas y el método de transporte
