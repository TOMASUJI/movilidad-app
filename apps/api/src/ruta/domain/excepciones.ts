// Excepciones del dominio de lugares, rutas y coste (HU06, HU07, HU15-HU24, HU27).
// Están todas aquí, en la base común, para que cada rama de historia no tenga que añadir las suyas.
// Cada excepción aparece una sola vez; el comentario indica las HU que la usan.


// falta seleccionar el origen o el destino
export class RouteEndpointsMissingException extends Error {
  constructor() {
    super('Hay que seleccionar el origen y el destino.');
    this.name = 'RouteEndpointsMissingException';
  }
}

// el origen no es una coordenada válida ni un topónimo existente
export class InvalidOriginException extends Error {
  constructor() {
    super('El origen no es válido.');
    this.name = 'InvalidOriginException';
  }
}

// el destino no es una coordenada válida ni un topónimo existente, p. ej. "Taza"
export class InvalidDestinationException extends Error {
  constructor() {
    super('El destino no es válido.');
    this.name = 'InvalidDestinationException';
  }
}

// el método de movilidad no es uno de los admitidos: coche, a pie o bicicleta
export class InvalidMobilityMethodException extends Error {
  constructor() {
    super('El método de movilidad seleccionado no es válido.');
    this.name = 'InvalidMobilityMethodException';
  }
}

// origen y destino coinciden
export class SameOriginDestinationException extends Error {
  constructor() {
    super('El origen y el destino no pueden ser el mismo.');
    this.name = 'SameOriginDestinationException';
  }
}

// no existe ninguna ruta posible entre origen y destino, p. ej. Castellón → Columbretes en coche
export class NoRoutePossibleException extends Error {
  constructor() {
    super('No existe ninguna ruta posible entre el origen y el destino.');
    this.name = 'NoRoutePossibleException';
  }
}

// no hay conexión con la API de rutas
export class APIConnectionException extends Error {
  constructor() {
    super('No hay conexión con la API.');
    this.name = 'APIConnectionException';
  }
}

// la API tarda más del tiempo máximo en responder
export class APITimeoutException extends Error {
  constructor() {
    super('Se ha agotado el tiempo de espera de la API.');
    this.name = 'APITimeoutException';
  }
}

// la API de rutas falla y no se puede calcular la ruta
export class RouteNotCalculableException extends Error {
  constructor() {
    super('No se ha podido calcular la ruta.');
    this.name = 'RouteNotCalculableException';
  }
}

// el usuario no tiene ningún vehículo registrado
export class NoVehiclesRegisteredException extends Error {
  constructor() {
    super('No hay ningún vehículo registrado.');
    this.name = 'NoVehiclesRegisteredException';
  }
}

// hay vehículos registrados pero ninguno seleccionado para la ruta
export class VehicleNotSelectedException extends Error {
  constructor() {
    super('No se ha seleccionado ningún vehículo.');
    this.name = 'VehicleNotSelectedException';
  }
}

// el método de transporte no es coche (a pie o bicicleta no tienen coste de combustible)
export class TransportModeNotCarException extends Error {
  constructor() {
    super('El coste del combustible solo se calcula para el método coche.');
    this.name = 'TransportModeNotCarException';
  }
}

// el servicio de precios no devuelve el precio del combustible o de la electricidad
export class FuelPriceUnavailableException extends Error {
  constructor() {
    super('El precio del combustible no está disponible.');
    this.name = 'FuelPriceUnavailableException';
  }
}



// el método es coche: no se pueden calcular calorías
export class NoCaloriesAvailableException extends Error {
  constructor() {
    super('No se pueden calcular calorías para rutas realizadas en coche.');
    this.name = 'NoCaloriesAvailableException';
  }
}

// todavía no se ha calculado ninguna ruta
export class RouteNotCalculatedException extends Error {
  constructor() {
    super('Hay que calcular la ruta antes de estimar las calorías.');
    this.name = 'RouteNotCalculatedException';
  }
}

// el peso del usuario no está disponible
export class UserWeightUnavailableException extends Error {
  constructor() {
    super('El peso del usuario no está disponible.');
    this.name = 'UserWeightUnavailableException';
  }
}


// la ruta no se ha podido calcular o no está disponible, no se puede guardar
export class RouteNotAvailableException extends Error {
  constructor() {
    super('La ruta no está disponible, no se puede guardar.');
    this.name = 'RouteNotAvailableException';
  }
}

// la misma ruta (mismos origen, destino, método y tipo) ya estaba guardada
export class RouteAlreadySavedException extends Error {
  constructor() {
    super('La ruta ya está guardada.');
    this.name = 'RouteAlreadySavedException';
  }
}

// los parámetros han cambiado tras calcular la ruta: hay que recalcular
export class RouteParametersChangedException extends Error {
  constructor() {
    super('Los parámetros han cambiado, hay que recalcular la ruta antes de guardarla.');
    this.name = 'RouteParametersChangedException';
  }
}

// fallo del almacenamiento al guardar la ruta
export class StorageUnavailableException extends Error {
  constructor() {
    super('No se ha podido guardar la ruta por un fallo de almacenamiento.');
    this.name = 'StorageUnavailableException';
  }
}

// la lista de rutas guardadas está vacía
export class NoSavedRoutesException extends Error {
  constructor() {
    super('No existen rutas guardadas.');
    this.name = 'NoSavedRoutesException';
  }
}

// la ruta no existe en la lista de rutas guardadas, p. ej. ya eliminada
export class RouteNotFoundException extends Error {
  constructor() {
    super('La ruta no existe en la lista de rutas guardadas.');
    this.name = 'RouteNotFoundException';
  }
}

// la ruta pertenece a otro usuario
export class RouteNotOwnedException extends Error {
  constructor() {
    super('La ruta pertenece a otro usuario.');
    this.name = 'RouteNotOwnedException';
  }
}

// la ruta está calculada pero no guardada, no puede marcarse como favorita
export class RouteNotSavedException extends Error {
  constructor() {
    super('La ruta no está guardada.');
    this.name = 'RouteNotSavedException';
  }
}

// la ruta ya es favorita; para quitarla se desmarca
export class RouteAlreadyFavoriteException extends Error {
  constructor() {
    super('La ruta ya está marcada como favorita.');
    this.name = 'RouteAlreadyFavoriteException';
  }
}

// ya hay 5 favoritos, no se puede marcar un sexto
export class FavoriteLimitExceededException extends Error {
  constructor() {
    super('Se ha alcanzado el máximo de 5 favoritos.');
    this.name = 'FavoriteLimitExceededException';
  }
}
