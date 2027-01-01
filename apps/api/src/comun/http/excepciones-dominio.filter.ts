// Filtro que convierte las excepciones de dominio en respuestas HTTP


import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';

// Qué código HTTP corresponde a cada excepción del dominio. Las que no están aquí son un 400.
const EXCEPCIONES_POR_ESTADO: Record<number, string[]> = {
  401: ['NotLoggedInUserException', 'WrongPasswordException'],
  404: [
    'NoPlacesOfInterestException',
    'NoSavedRoutesException',
    'NoVehiclesRegisteredException',
    'PlaceNotFoundException',
    'RouteNotFoundException',
    'RouteNotSavedException',
    'VehicleNotRegisteredException',
  ],
  409: [
    'UserExistsAlreadyException',
    'CarAlreadyAddedException',
    'PlaceAlreadyAddedException',
    'RouteAlreadySavedException',
    'RouteAlreadyFavoriteException',
    'AliasAlreadyInUseException',
    'FavoriteLimitExceededException',
    'RouteFavoriteLimitExceededException',
    'UsingPlaceException',
    'VehicleCurrentlyUsingException',
    'PlaceInSavedRouteException',
    'VehicleInSavedRouteException',
    'InProgressProcessException',
  ],
  422: ['RouteNotCalculableException'],
  503: ['APIConnectionException', 'GeocodingUnavailableException'],
};

function estadoDe(nombreExcepcion: string): number {
  for (const [estado, nombres] of Object.entries(EXCEPCIONES_POR_ESTADO)) {
    if (nombres.includes(nombreExcepcion)) return Number(estado);
  }
  return 400;
}

// @Catch() sin nada: atrapa TODAS las excepciones que salgan de los controladores,
// como un @ControllerAdvice con @ExceptionHandler en Spring.
@Catch()
export class ExcepcionesDominioFilter implements ExceptionFilter {
  catch(excepcion: unknown, host: ArgumentsHost): void {
    const respuesta = host.switchToHttp().getResponse<Response>();

    // 1. Excepciones propias de Nest (p. ej. ruta inexistente → 404): se dejan como están
    if (excepcion instanceof HttpException) {
      respuesta.status(excepcion.getStatus()).json(excepcion.getResponse());
      return;
    }

    // 2. Excepciones de nuestro dominio: su código y { error, mensaje } para el frontend
    if (excepcion instanceof Error && excepcion.name.endsWith('Exception')) {
      respuesta.status(estadoDe(excepcion.name)).json({ error: excepcion.name, mensaje: excepcion.message });
      return;
    }

    // 3. Cualquier otro fallo es un error nuestro: 500 sin dar detalles internos
    respuesta.status(500).json({ error: 'ErrorInterno', mensaje: 'Error interno del servidor.' });
  }
}
