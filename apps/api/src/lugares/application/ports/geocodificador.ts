// Puerto (interfaz) para convertir un topónimo en coordenadas (HU07).
// El adaptador real llamará a la API de geocodificación de openrouteservice;
// en las pruebas de integración se sustituirá por un mock.

import type { DatosLugar } from '../../domain/lugar.js';

export interface Geocodificador {
  buscar(toponimo: string): Promise<DatosLugar | null>;   // null = no existe ningún lugar con ese nombre
}

export const GEOCODIFICADOR = Symbol('GEOCODIFICADOR');
