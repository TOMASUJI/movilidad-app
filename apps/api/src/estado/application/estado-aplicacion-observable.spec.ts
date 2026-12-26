import { describe, expect, it, vi } from 'vitest';

import type { EstadoAplicacion } from '../domain/estado-aplicacion.js';
import { EstadoAplicacionObservable } from './estado-aplicacion-observable.js';
import type { ObservadorEstado } from './ports/observador-estado.js';

describe('EstadoAplicacionObservable', () => {
  const estadoInicial: EstadoAplicacion = {
    tema: 'claro',
    idioma: 'es',
    metodoPredeterminado: 'A_PIE',
    idVehiculoPredeterminado: null,
    mapa: {
      latitud: 40.4469,
      longitud: -3.7037,
      zoom: 12,
    },
  };

  it('notifica el nuevo estado a todos los observadores suscritos', async () => {
    // GIVEN: un observable con dos observadores suscritos.
    const observable = new EstadoAplicacionObservable(
      structuredClone(estadoInicial),
    );

    const actualizarPrimero = vi.fn(async (_estado: EstadoAplicacion) => {});
    const actualizarSegundo = vi.fn(async (_estado: EstadoAplicacion) => {});

    const primero: ObservadorEstado = {
      actualizar: actualizarPrimero,
    };
    const segundo: ObservadorEstado = {
      actualizar: actualizarSegundo,
    };

    observable.suscribir(primero);
    observable.suscribir(segundo);

    // WHEN: cambia el estado.
    const nuevoEstado: EstadoAplicacion = {
      ...structuredClone(estadoInicial),
      tema: 'oscuro',
    };

    await observable.actualizar(nuevoEstado);

    // THEN: ambos reciben exactamente una notificación con el nuevo estado.
    expect(actualizarPrimero).toHaveBeenCalledTimes(1);
    expect(actualizarPrimero).toHaveBeenCalledWith(nuevoEstado);

    expect(actualizarSegundo).toHaveBeenCalledTimes(1);
    expect(actualizarSegundo).toHaveBeenCalledWith(nuevoEstado);

    expect(observable.obtenerEstado()).toEqual(nuevoEstado);
  });

  it('deja de notificar al observador desuscrito y mantiene los demás', async () => {
    // GIVEN: dos observadores suscritos.
    const observable = new EstadoAplicacionObservable(
      structuredClone(estadoInicial),
    );

    const actualizarPrimero = vi.fn(async (_estado: EstadoAplicacion) => {});
    const actualizarSegundo = vi.fn(async (_estado: EstadoAplicacion) => {});

    const primero: ObservadorEstado = {
      actualizar: actualizarPrimero,
    };
    const segundo: ObservadorEstado = {
      actualizar: actualizarSegundo,
    };

    observable.suscribir(primero);
    observable.suscribir(segundo);

    // WHEN: desuscribe al primero y cambia el estado.
    observable.desuscribir(primero);

    const nuevoEstado: EstadoAplicacion = {
      ...structuredClone(estadoInicial),
      idioma: 'ca',
    };

    await observable.actualizar(nuevoEstado);

    // THEN: únicamente el segundo recibe el cambio.
    expect(actualizarPrimero).not.toHaveBeenCalled();
    expect(actualizarSegundo).toHaveBeenCalledTimes(1);
    expect(actualizarSegundo).toHaveBeenCalledWith(nuevoEstado);
  });
});
