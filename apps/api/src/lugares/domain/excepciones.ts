// Excepciones del dominio de lugares de interés (HU06-HU10).
// Están todas aquí, en la base común, para que cada rama de historia no tenga que añadir las suyas.


// HU06: lugar ya guardado
export class PlaceAlreadyAddedException extends Error {
  constructor() {
    super('El lugar ya está guardado.');
    this.name = 'PlaceAlreadyAddedException';
  }
}

// HU06: latitud fuera de [-90, 90] o longitud fuera de [-180, 180]
export class CoordinatesOutOfBoundsException extends Error {
  constructor() {
    super('Las latitud tiene que estar entre -90 y 90 y la longitud entre -180 y 180.');
    this.name = 'CoordinatesOutOfBoundsException';
  }
}

// HU06: las coordenadas están vacías, no són números, con coma
export class InvalidCoordinatesException extends Error {
  constructor() {
    super('Las coordenadas no son válidas.');
    this.name = 'InvalidCoordinatesException';
  }
}

// HU07: el servicio de geocodificación no encuentra ese topónimo
export class InvalidToponymException extends Error {
  constructor() {
    super('No se ha encontrado ningún lugar con ese topónimo.');
    this.name = 'InvalidToponymException';
  }
}

// HU07: el servicio de geocodificación no responde o no está disponible
export class GeocodingUnavailableException extends Error {
  constructor() {
    super('El servicio de geocodificación no está disponible.');
    this.name = 'GeocodingUnavailableException';
  }
}

// HU08: el usuario no tiene ningún lugar dado de alta
export class NoPlacesOfInterestException extends Error {
  constructor() {
    super('No hay lugares de interés dados de alta.');
    this.name = 'NoPlacesOfInterestException';
  }
}

// HU09: el lugar se está usando (por ejemplo, en un cálculo de ruta en marcha)
export class UsingPlaceException extends Error {
  constructor() {
    super('El lugar se está utilizando.');
    this.name = 'UsingPlaceException';
  }
}

// HU09: el lugar forma parte de una ruta guardada
export class PlaceInSavedRouteException extends Error {
  constructor() {
    super('El lugar está guardado en una ruta.');
    this.name = 'PlaceInSavedRouteException';
  }
}

// HU09, HU10: el lugar no existe o no es de ese usuario
export class PlaceNotFoundException extends Error {
  constructor() {
    super('El lugar no existe.');
    this.name = 'PlaceNotFoundException';
  }
}

// HU10: alias vacío, supera longitud máxima o con caracteres no permitidos
export class InvalidAliasException extends Error {
  constructor() {
    super('El alias no es válido.');
    this.name = 'InvalidAliasException';
  }
}

// HU10: alias repetido
export class AliasAlreadyInUseException extends Error {
  constructor() {
    super('El alias ya está asignado a otro lugar de interés.');
    this.name = 'AliasAlreadyInUseException';
  }
}
