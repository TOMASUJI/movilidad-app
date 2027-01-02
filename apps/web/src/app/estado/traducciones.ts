// Traduce los datos de la API (en español, como la base de datos) a los modelos que usan
// las pantallas de la maqueta (en inglés). Así las pantallas no dependen de la API.
import type { Lugar, ModoTransporte, Punto, Ruta, TipoMotor, TipoRuta, Usuario, Vehiculo } from '../api/api.models';
import type { TransportMode } from '../components/explore/explore.component';
import type { UserPreferences, UserProfile, VehicleSummary } from '../components/profile/profile.models';
import type { SavedPlace, SavedRoute } from '../components/saved/saved.models';
import type { VehicleFormData } from '../components/vehicles/vehicles.models';

export const MODO_API: Record<TransportMode, ModoTransporte> = { coche: 'COCHE', bici: 'BICICLETA', 'a-pie': 'A_PIE' };

const COMBUSTIBLE: Record<TipoMotor, string> = {
  GASOLINA: 'Gasolina',
  DIESEL: 'Diésel',
  HIBRIDO: 'Híbrido',
  ELECTRICO: 'Eléctrico',
};

export function tipoMotorDe(combustible: string): TipoMotor {
  const tipo = (Object.keys(COMBUSTIBLE) as TipoMotor[]).find((clave) => COMBUSTIBLE[clave] === combustible);
  return tipo ?? 'GASOLINA';
}

export function nombreLugar(lugar: Lugar): string {
  return lugar.alias ?? lugar.nombre;
}

// Un lugar guardado como punto de una ruta
export function aPunto(lugar: Lugar): Punto {
  return { nombre: nombreLugar(lugar), latitud: lugar.latitud, longitud: lugar.longitud, idLugar: lugar.id };
}

export function aLugarGuardado(lugar: Lugar): SavedPlace {
  const alias = lugar.alias?.toLowerCase();
  return {
    id: lugar.id,
    name: nombreLugar(lugar),
    address: lugar.alias ? lugar.nombre : `${lugar.latitud.toFixed(4)}, ${lugar.longitud.toFixed(4)}`,
    kind: alias === 'casa' ? 'home' : alias === 'trabajo' ? 'work' : 'park',
  };
}

export function aRutaGuardada(ruta: Ruta, lugares: readonly Lugar[]): SavedRoute {
  const nombre = (id: string) => {
    const lugar = lugares.find((l) => l.id === id);
    return lugar ? nombreLugar(lugar) : '—';
  };
  return {
    id: ruta.id,
    origin: nombre(ruta.idOrigen),
    destination: nombre(ruta.idDestino),
    mode: ruta.modo === 'COCHE' ? 'car' : 'bike',
    duration: `${ruta.duracionMinutos} min`,
    distance: kilometros(ruta.distanciaKm),
    eco: ruta.tipo === 'ECOLOGICA',
  };
}

export function aPerfil(usuario: Usuario): UserProfile {
  return {
    id: usuario.id,
    name: usuario.nombre ?? usuario.correo,
    email: usuario.correo,
    phone: usuario.telefono ?? '',
    city: usuario.ciudad ?? '',
  };
}

export function aPreferencias(usuario: Usuario): UserPreferences {
  return {
    usualTransport: 'coche',
    usualVehicleId: usuario.idVehiculoDefecto ?? '',
    prioritizeEco: usuario.tipoRutaDefecto === 'ECOLOGICA',
    avoidTolls: false,
    fuelPricePerLiter: 0,
  };
}

export function aResumenVehiculo(vehiculo: Vehiculo, idPorDefecto: string | null): VehicleSummary {
  return {
    id: vehiculo.id,
    name: `${vehiculo.marca} ${vehiculo.modelo}`,
    plate: vehiculo.matricula,
    engine: vehiculo.motor,
    consumption: numero(vehiculo.consumo, 1),
    primary: vehiculo.id === idPorDefecto,
  };
}

export function aFormularioVehiculo(vehiculo: Vehiculo, idPorDefecto: string | null): VehicleFormData {
  return {
    id: vehiculo.id,
    brand: vehiculo.marca,
    model: vehiculo.modelo,
    plate: vehiculo.matricula,
    engine: vehiculo.motor,
    fuelType: COMBUSTIBLE[vehiculo.tipoMotor],
    avgConsumption: numero(vehiculo.consumo, 1),
    isPrimary: vehiculo.id === idPorDefecto,
    activeRouteName: '',
  };
}

export const FORMULARIO_VACIO: VehicleFormData = {
  id: '',
  brand: '',
  model: '',
  plate: '',
  engine: '',
  fuelType: 'Gasolina',
  avgConsumption: '',
  isPrimary: false,
  activeRouteName: '',
};

export const TIPO_RUTA: Record<'quick' | 'short' | 'eco' | 'economical', TipoRuta> = {
  quick: 'RAPIDA',
  short: 'CORTA',
  eco: 'ECOLOGICA',
  economical: 'ECONOMICA',
};

export function kilometros(km: number): string {
  return `${numero(km, 1)} km`;
}

// 6.5 → "6,5" (formato español)
export function numero(valor: number, decimales: number): string {
  return new Intl.NumberFormat('es-ES', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valor);
}
