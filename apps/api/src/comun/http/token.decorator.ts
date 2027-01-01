// Todos los servicios piden un token, el frontend lo enviará en cada petición así: "Autorization: Bearer 3f2a..."


import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

// @Token(): saca el token de la cabecera "Authorization: Bearer <token>" de la petición.
// Si no viene, devuelve '' y el servicio lanzará NotLoggedInUserException (→ 401).
export const Token = createParamDecorator((_dato: unknown, contexto: ExecutionContext): string => {
  const peticion = contexto.switchToHttp().getRequest<Request>();
  const cabecera = peticion.headers.authorization ?? '';
  return cabecera.startsWith('Bearer ') ? cabecera.slice('Bearer '.length).trim() : '';
});
