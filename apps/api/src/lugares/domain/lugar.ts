// Entidades del dominio de lugares de interés (R2).

// ###### BLOQUE 1 ###### El lugar de interés (una fila de la tabla "lugares")
export interface Lugar {
  id: string;
  idUsuario: string;             // De quién es el lugar
  nombre: string;                // "C/ de Teruel, 15", "Parque de El Retiro" o "40.414721, -3.683593"
  latitud: number;
  longitud: number;
  alias: string | null;          // HU10: "Casa"; null = sin alias
  favorito: boolean;             // HU25 (iteración 3)
}

// ###### BLOQUE 2 ###### Un punto en el mapa (HU06: alta por coordenadas o clic en el mapa)
export interface Coordenadas {
  latitud: number;               // De -90 a 90
  longitud: number;              // De -180 a 180
}

// ###### BLOQUE 3 ###### Lo que se guarda al dar de alta un lugar (HU06 y HU07)
// Sin id, idUsuario, alias ni favorito: el id lo pone la base de datos, el usuario sale de la sesión
// y un lugar nuevo no tiene alias ni es favorito.
export interface DatosLugar extends Coordenadas {
  nombre: string;
}
