// Entidades del dominio de ruta (R4)
// ###### BLOQUE 1 ###### El tipo de como va realizar la ruta
 // Mismos valores que el enum ModoTransporte de schema.prisma: lo que devuelve Prisma encaja sin convertir.
export type ModoTransporte = 'COCHE' | 'A_PIE' | 'BICICLETA'

// Mismos valores que el enum TipoRuta de schema.prisma: lo que devuelve Prisma encaja sin convertir
export type TipoRuta = 'RAPIDA' | 'CORTA' | 'ECONOMICA' | 'ECOLOGICA'
// ###### BLOQUE 2 ###### La ruta (una fila de la tabla "rutas")
export interface Ruta {
  id: string;
  idUsuario: string;
  idOrigen: string;  // id de lugares guardados porque para guardar una ruta se necesita que los lugares esten guardados
  idDestino: string;
  idVehiculo: string | null;
  tipo: TipoRuta;
  modo: ModoTransporte;
  distanciaKm: number;
  duracionMinutos: number;
  coste: number | null;
  trayecto: LineaRuta;
  favorito: boolean;
  nombre: string | null;
}


//  ###### BLOQUE 3 ###### Unión discriminada.
// Es decir que un PuntoRuta puede ser o tipo lugar que necesita un string (idLugar)
// o un toponimo o coordenadas con latitud y longitud.
// Se especifica así:
// const a: PuntoRuta = { tipo: 'lugar', idLugar: 'abc-123' };
// const b: PuntoRuta = { tipo: 'toponimo', toponimo: 'Plaza Mayor, Madrid' };    // ✅
// const c: PuntoRuta = { tipo: 'coordenadas', latitud: 40.45, longitud: -3.70 };
export type PuntoRuta =
| { tipo: 'lugar'; idLugar: string}
| { tipo: 'toponimo'; toponimo: string}
| { tipo: 'coordenadas'; latitud: number; longitud: number};


//  ###### BLOQUE 3 ###### Lo que el usuario pide para Calcular la ruta
export interface SolicitudRuta {
  origen: PuntoRuta;
  destino: PuntoRuta;
  modo: ModoTransporte;
}

export interface LineaRuta {
  type: 'LineString';
  coordinates: [number, number][];
}

// ###### BLOQUE 4 ###### Lo que devuelve la API de rutas
// (salida del cálculo, aún sin guardar)
export interface RutaCalculada {
  distanciaKm: number;
  duracionMinutos: number;
  trayecto: LineaRuta;
}

// ###### BLOQUE 5 ###### Los datos que se piden al querer guardar una ruta (HU22)
// No ponemos la id de la ruta porque lo pone la bbdd, la id del usuario sale de su sesión
// las ids del origen i destino salen de los lugares y una ruta nueva nunca es favorita.
export interface DatosRuta {
  idOrigen: string;
  idDestino: string;
  tipo: TipoRuta;
  modo: ModoTransporte;
  idVehiculo?: string;
  distanciaKm: number;
  duracionMinutos: number;
  trayecto: LineaRuta;
  coste?: number;
  nombre?: string;
}

// ###### BLOQUE 6 ###### Datos necesarios para hacer el calculo del coste de la ruta
export interface SolicitudCosteRuta {
  distanciaKm: number;
  duracionMinutos: number;
  modo: ModoTransporte;
}

// ###### BLOQUE 7 ###### Rutas candidatas y resultados de optimización (HU20-21)
export interface RutaCandidata extends RutaCalculada {
  emisionesKgCO2?: number;
}

export interface RutaEcologicaCalculada extends RutaCalculada {
  modo: ModoTransporte;
  emisionesKgCO2: number;
  unidadEmisiones: 'kg CO2';
}

export interface RutaEconomicaCalculada extends RutaCalculada {
  costeEnergia: number;
  tipoCoste: 'COMBUSTIBLE' | 'ELECTRICIDAD';
}

