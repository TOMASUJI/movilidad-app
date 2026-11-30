// Entidades del dominio de vehículos (R3): qué es un vehículo para nuestra app.

// ###### BLOQUE 1 ###### El tipo de motor
// Mismos valores que el enum TipoMotor de schema.prisma: lo que devuelve Prisma encaja sin convertir.

export type TipoMotor = 'GASOLINA' | 'DIESEL' | 'ELECTRICO' | 'HIBRIDO';

// ###### BLOQUE 2 ###### El vehículo (una fila de la tabla "vehiculos")
export interface Vehiculo {
  id: string;
  idUsuario: string;
  matricula: string;
  marca: string;
  modelo: string;
  motor: string;
  tipoMotor: TipoMotor;
  consumo: number;
  favorito: boolean;
}

// ###### BLOQUE 3 ###### Los datos que se piden al dar de alta un vehículo (HU11)
// Sin id, idUsuario ni favorito: el id lo pone la base de datos, el usuario sale de la sesión
// y un vehículo nuevo nunca es favorito.
export interface DatosVehiculo {
  matricula: string;
  marca: string;
  modelo: string;
  motor: string;
  tipoMotor: TipoMotor;
  consumo: number;
}

// ###### BLOQUE 4 ###### Los cambios que se pueden pedir al modificar un vehículo (HU14)
// Partial = todos opcionales: solo se envía lo que se quiere cambiar.
// La matrícula está para que el servicio pueda rechazarla (LicensePlateChangeException).
export type CambiosVehiculo = Partial<DatosVehiculo>;

