// Puerto (interfaz) para buscar lugares SIN guardarlos: sugerencias mientras se escribe
// y el nombre del sitio que hay en unas coordenadas (al tocar el mapa).
// El adaptador real usa el geocodificador de openrouteservice; en las pruebas, un mock.

import type { Coordenadas, DatosLugar } from '../../domain/lugar.js';

export interface BuscadorLugares {
  sugerencias(texto: string): Promise<DatosLugar[]>;          // Hasta 5 lugares que encajan con el texto
  nombreDe(coordenadas: Coordenadas): Promise<string | null>;  // null = no se sabe cómo se llama ese punto
}

export const BUSCADOR_LUGARES = Symbol('BUSCADOR_LUGARES');
