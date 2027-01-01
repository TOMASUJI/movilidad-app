import { NotFoundException, type ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ExcepcionesDominioFilter } from './excepciones-dominio.filter.js';
import { NotLoggedInUserException } from '../../usuarios/domain/excepciones.js';
import { APIConnectionException, RouteAlreadySavedException } from '../../rutas/domain/excepciones.js';
import { InvalidCoordinatesException } from '../../lugares/domain/excepciones.js';

// Respuesta HTTP falsa: solo apunta con qué se llama a status() y json()
function hostFalso() {
  const respuesta = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
  const host = { switchToHttp: () => ({ getResponse: () => respuesta }) } as unknown as ArgumentsHost;
  return { host, respuesta };
}

describe('ExcepcionesDominioFilter', () => {
  const filtro = new ExcepcionesDominioFilter();

  it.each([
    [new NotLoggedInUserException(), 401],
    [new RouteAlreadySavedException(), 409],
    [new APIConnectionException(), 503],
    [new InvalidCoordinatesException(), 400],
  ])('traduce %s al código HTTP %i', (excepcion, estado) => {
    const { host, respuesta } = hostFalso();

    filtro.catch(excepcion, host);

    expect(respuesta.status).toHaveBeenCalledWith(estado);
    expect(respuesta.json).toHaveBeenCalledWith({ error: excepcion.name, mensaje: excepcion.message });
  });

  it('respeta las excepciones HTTP de Nest', () => {
    const { host, respuesta } = hostFalso();

    filtro.catch(new NotFoundException(), host);

    expect(respuesta.status).toHaveBeenCalledWith(404);
  });

  it('un error inesperado es un 500 sin detalles internos', () => {
    const { host, respuesta } = hostFalso();

    filtro.catch(new TypeError('x is undefined'), host);

    expect(respuesta.status).toHaveBeenCalledWith(500);
    expect(respuesta.json).toHaveBeenCalledWith({ error: 'ErrorInterno', mensaje: 'Error interno del servidor.' });
  });
});
