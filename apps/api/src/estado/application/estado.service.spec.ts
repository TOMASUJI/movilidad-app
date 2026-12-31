import { describe, expect, it, vi } from 'vitest';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { EstadoAplicacion } from '../domain/estado-aplicacion.js';
import { EstadoService } from './estado.service.js';
import type { EstadoRepository } from './ports/estado.repository.js';
import type { ObservadorEstado } from './ports/observador-estado.js';

const estadoInicial: EstadoAplicacion = {
  tema: 'claro',
  mapa: { latitud: 40.4469, longitud: -3.7037, zoom: 12 },
};
const oscuro: EstadoAplicacion = { ...estadoInicial, tema: 'oscuro' };

// Solo se necesita la identificación del usuario para estas pruebas unitarias.
const sesionDeAna = {
  usuarioDeSesion: async () => ({ id: 'ana' }),
} as unknown as SesionService;

const repositorioVacio: EstadoRepository = {
  cargar: async () => null,
  guardar: async () => {},
};

describe('EstadoService (sujeto del patrón Observer)', () => {
  it('crea los observadores una sola vez por usuario y notifica cada cambio', async () => {
    const observador: ObservadorEstado = {
      actualizar: vi.fn(async () => {}),
    };
    const crearObservadores = vi.fn(() => [observador]);
    const servicio = new EstadoService(
      sesionDeAna,
      repositorioVacio,
      estadoInicial,
      crearObservadores,
    );

    await servicio.actualizar('token', oscuro);
    await servicio.actualizar('token', estadoInicial);

    expect(crearObservadores).toHaveBeenCalledTimes(1);
    expect(crearObservadores).toHaveBeenCalledWith('ana');
    expect(observador.actualizar).toHaveBeenCalledTimes(2);
    expect(observador.actualizar).toHaveBeenLastCalledWith(estadoInicial);
  });

  it('no notifica a los observadores al recuperar el estado', async () => {
    const observador: ObservadorEstado = {
      actualizar: vi.fn(async () => {}),
    };
    const servicio = new EstadoService(
      sesionDeAna,
      repositorioVacio,
      estadoInicial,
      () => [observador],
    );

    await servicio.recuperar('token');

    expect(observador.actualizar).not.toHaveBeenCalled();
  });
});
