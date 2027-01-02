//Es un "peaje" por el que pasa cada petición antes de salir. Así no hay que acordarse de poner el token a mano en cada llamada.

// peticion.clone(...): en Angular las peticiones son inmutables, como un String en Java. No se modifican: se hace una copia con la cabecera añadida.

import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TokenService } from './token.service';

// Se ejecuta antes de CADA petición HTTP: si hay sesión, añade "Authorization: Bearer <token>".
// Es la otra mitad del decorador @Token() de la API.
export const tokenInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const token = inject(TokenService).token();
  if (!token) {
    return siguiente(peticion);
  }
  return siguiente(peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
