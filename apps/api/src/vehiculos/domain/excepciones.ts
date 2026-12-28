// Excepciones del dominio de vehículos (HU11-HU14 y HU26).
// Están todas aquí, en la base común, para que cada rama de historia no tenga que añadir las suyas.

export class CarAlreadyAddedException extends Error {
  constructor(){
    super('Este coche ya está dado de alta.');
    this.name = "CarAlreadyAddedException";
  }
}

export class LicensePlateInvalidException extends Error {
  constructor(){
    super('Matrícula invalida, el formato de la matrícula española es NNNNLLL (N-número, L-letra).');
    this.name = "LicensePlateInvalidException";

  }
}

export class FuelConsumptionInvalidException extends Error {
  constructor(){
    super('El consumo no puede ser cero o negativo.');
    this.name = "FuelConsumptionInvalidException";
  }
}

export class CarModelMissingException extends Error {
  constructor(){
    super('No se ha insertado el modelo del coche.');
    this.name = "CarModelMissingException";
  }
}

export class CarBrandMissingException extends Error {
  constructor(){
    super('No se ha insertado la marca del coche.');
    this.name = "CarBrandMissingException";
  }
}

export class NoVehiclesRegisteredException extends Error {
  constructor(){
    super('No existen vehiculos guardados.');
    this.name = "NoVehiclesRegisteredException";
  }
}

export class VehicleCurrentlyUsingException extends Error {
  constructor(){
    super('Vehiculo actualmente en uso.');
    this.name = "VehicleCurrentlyUsingException";
  }
}

export class VehicleInSavedRouteException extends Error {
  constructor(){
    super('Vehiculo guardado en la ruta.');
    this.name = "VehicleInSavedRouteException";
  }
}

export class LicensePlateChangeException extends Error {
  constructor(){
    super('No se puede cambiar la matrícula.');
    this.name = "LicensePlateChangeException";
  }
}

export class EngineTypeInvalidException extends Error {
  constructor(){
    super('Ese tipo de combustible no existe.');
    this.name = "EngineTypeInvalidException";
  }
}

export class FavoriteLimitExceededException extends Error {
  constructor(){
    super('No se pueden marcar más de cinco vehículos como favoritos.');
    this.name = "FavoriteLimitExceededException";
  }
}

// HU28: el vehículo no está entre los vehículos registrados del usuario
export class VehicleNotRegisteredException extends Error {
  constructor() {
    super('El vehículo no está registrado.');
    this.name = 'VehicleNotRegisteredException';
  }
}
