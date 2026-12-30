// Excepciones de dominio para las historias de usuario de rutas de esta iteración.

// HU15 y HU19: el destino no es válido.
export class InvalidDestinationException extends Error {
  constructor() {
    super('El destino no es válido.');
    this.name = 'InvalidDestinationException';
  }
}

// HU17: no se pueden calcular calorías para una ruta en coche.
export class NoCaloriesAvailableException extends Error {
  constructor() {
    super('No se pueden calcular calorías para rutas realizadas en coche.');
    this.name = 'NoCaloriesAvailableException';
  }
}

// HU18 y HU21: no hay conexión con la API de rutas.
export class APIConnectionException extends Error {
  constructor() {
    super('No hay conexión con la API.');
    this.name = 'APIConnectionException';
  }
}

// HU20: el usuario no ha seleccionado un vehículo.
export class NoVehicleSelectedException extends Error {
  constructor() {
    super('No se ha seleccionado ningún vehículo.');
    this.name = 'NoVehicleSelectedException';
  }
}

// HU22: la ruta no está disponible o no se ha podido calcular para guardarla.
export class RouteNotAvailableException extends Error {
  constructor() {
    super('La ruta no está disponible, no se puede guardar.');
    this.name = 'RouteNotAvailableException';
  }
}

// HU23: el usuario no tiene rutas guardadas.
export class NoSavedRoutesException extends Error {
  constructor() {
    super('No existen rutas guardadas.');
    this.name = 'NoSavedRoutesException';
  }
}

// HU24 y HU27: la ruta no está disponible para la operación solicitada.
// Se usa el mismo error si no existe, no pertenece al usuario o no está guardada.
export class RouteUnavailableException extends Error {
  constructor() {
    super('La ruta no está disponible para la operación solicitada.');
    this.name = 'RouteUnavailableException';
  }
}

export class RouteNotFoundException extends Error {
  constructor() {
    super('La ruta no se ha encontrado.');
    this.name = 'RouteNotFoundException';
  }
}

export class RouteNotCalculableException extends Error {
  constructor() {
    super('La ruta no se ha podido calcular correctamente.');
    this.name = 'RouteNotCalculableException';
  }
}
export class RouteAlreadySavedException extends Error {
  constructor() {
    super('La ruta ya está guardada');
    this.name = 'RouteAlreadySavedException';
  }
}
export class RouteNotSavedException extends Error {
  constructor() {
    super('La ruta no está guardada para este usuario');
    this.name = 'RouteNotSavedException';
  }
}
export class RouteAlreadyFavoriteException extends Error {
  constructor() {
    super('La ruta ya es favorita');
    this.name = 'RouteAlreadyFavoriteException';
  }
}

export class RouteFavoriteLimitExceededException extends Error {
  constructor() {
    super('Se ha alcanzado el límite de cinco rutas favoritas');
    this.name = 'RouteFavoriteLimitExceededException';
  }
}

// HU29: el tipo de ruta por defecto no es ninguno de los disponibles
export class InvalidRouteTypeException extends Error {
  constructor() {
    super('El tipo de ruta indicado no es válido.');
    this.name = 'InvalidRouteTypeException';
  }
}
