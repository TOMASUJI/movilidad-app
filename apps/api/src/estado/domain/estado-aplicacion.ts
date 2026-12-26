import type { ModoTransporte } from '../../rutas/domain/ruta.js';

// Preferencias y vista del mapa que recuperaremos al iniciar.
// Los contenidos (lugares, vehículos y rutas) permanecen en sus propias tablas.
export interface EstadoAplicacion {
  tema: string;
  idioma: string;
  metodoPredeterminado: ModoTransporte;

  // Referencia al vehículo elegido; null si no hay ninguno.
  idVehiculoPredeterminado: string | null;

  mapa: {
    latitud: number;
    longitud: number;
    zoom: number;
  };
}

// La versión permite detectar formatos antiguos o incompatibles.
export interface EstadoPersistido {
  version: 1;
  estado: EstadoAplicacion;
}

// El frontend utilizará estos códigos para mostrar el aviso correspondiente.
export type AvisoRecuperacion =
  | 'DATOS_CORRUPTOS'
  | 'VERSION_INCOMPATIBLE'
  | 'ALMACENAMIENTO_NO_DISPONIBLE';

// Devuelve el estado que debe aplicarse y cómo se ha obtenido.
export interface ResultadoRecuperacion {
  estado: EstadoAplicacion;
  origen: 'PERSISTIDO' | 'INICIAL';

  // Sin aviso en una recuperación correcta o en el primer uso.
  aviso: AvisoRecuperacion | null;
}