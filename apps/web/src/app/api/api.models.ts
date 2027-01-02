// Los mismos datos que devuelve la API (apps/api/src/*/domain). Describen la fomra del JSON que llega de la API

export type ModoTransporte = 'COCHE' | 'A_PIE' | 'BICICLETA';
export type TipoRuta = 'RAPIDA' | 'CORTA' | 'ECONOMICA' | 'ECOLOGICA';
export type TipoMotor = 'GASOLINA' | 'DIESEL' | 'ELECTRICO' | 'HIBRIDO';

export interface Usuario {
  id: string;
  correo: string;
  nombre: string | null;
  telefono: string | null;
  ciudad: string | null;
  idVehiculoDefecto: string | null;
  tipoRutaDefecto: TipoRuta | null;
}

export interface Vehiculo {
  id: string;
  matricula: string;
  marca: string;
  modelo: string;
  motor: string;
  tipoMotor: TipoMotor;
  consumo: number;
}

export type DatosVehiculo = Omit<Vehiculo, 'id'>;

export interface Lugar {
  id: string;
  nombre: string;
  latitud: number;
  longitud: number;
  alias: string | null;
  favorito: boolean;
}

export interface LineaRuta {
  type: 'LineString';
  coordinates: [number, number][];   // [longitud, latitud], como en GeoJSON
}

export interface RutaCalculada {
  distanciaKm: number;
  duracionMinutos: number;
  trayecto: LineaRuta;
}

export interface Ruta extends RutaCalculada {
  id: string;
  idOrigen: string;
  idDestino: string;
  tipo: TipoRuta;
  modo: ModoTransporte;
  coste: number | null;
}

export interface Coste {
  valor: number;
  unidad: 'EUR' | 'kcal';
  tipo: 'COMBUSTIBLE' | 'ELECTRICIDAD' | 'CALORIAS';
}

// Un punto de una ruta (origen o destino): un lugar guardado (con idLugar) o un sitio
// buscado o tocado en el mapa que todavía no está guardado (sin idLugar)
export interface Punto {
  nombre: string;
  latitud: number;
  longitud: number;
  idLugar?: string;
}

// Lo que responde la API cuando algo falla: { error: 'WrongPasswordException', mensaje: '...' }
export interface ErrorApi {
  error: string;
  mensaje: string;
}
