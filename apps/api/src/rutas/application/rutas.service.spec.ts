// Prueba unitaria: calcular una ruta con puntos que no son lugares guardados (HU15)
import { describe, expect, it, vi } from 'vitest';
import { RutasService } from './rutas.service.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import type { Geocodificador } from '../../lugares/application/ports/geocodificador.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import { InvalidDestinationException } from '../domain/excepciones.js';

const RUTA = { distanciaKm: 9, duracionMinutos: 12, trayecto: { type: 'LineString' as const, coordinates: [] } };

function preparar(geocodificado: { nombre: string; latitud: number; longitud: number } | null = null) {
  const sesion = { usuarioDeSesion: vi.fn().mockResolvedValue({ id: 'u1' }) } as unknown as SesionService;
  const calculador = { calcular: vi.fn().mockResolvedValue(RUTA), calcularAlternativas: vi.fn() } as unknown as CalculadorRutas;
  const geocodificador: Geocodificador = { buscar: vi.fn().mockResolvedValue(geocodificado) };
  // Las demás dependencias no se usan en estos casos
  const servicio = new RutasService({} as never, sesion, calculador, {} as never, {} as never, {} as never, geocodificador);
  return { servicio, calculador };
}

describe('RutasService con coordenadas y topónimos', () => {
  it('calcula la ruta entre dos puntos del mapa sin necesidad de guardarlos', async () => {
    const { servicio, calculador } = preparar();

    const ruta = await servicio.calcularRuta('tok', {
      origen: { tipo: 'coordenadas', latitud: 39.98, longitud: -0.05 },
      destino: { tipo: 'coordenadas', latitud: 39.93, longitud: -0.1 },
      modo: 'BICICLETA',
    });

    expect(ruta).toEqual(RUTA);
    expect(calculador.calcular).toHaveBeenCalledWith(
      { latitud: 39.98, longitud: -0.05 },
      { latitud: 39.93, longitud: -0.1 },
      'BICICLETA',
    );
  });

  it('un topónimo se convierte en coordenadas con el geocodificador', async () => {
    const { servicio, calculador } = preparar({ nombre: 'Vila-real', latitud: 39.93, longitud: -0.1 });

    await servicio.calcularRuta('tok', {
      origen: { tipo: 'coordenadas', latitud: 39.98, longitud: -0.05 },
      destino: { tipo: 'toponimo', toponimo: 'Vila-real' },
      modo: 'COCHE',
    });

    expect(calculador.calcular).toHaveBeenCalledWith(expect.anything(), { latitud: 39.93, longitud: -0.1 }, 'COCHE');
  });

  it('coordenadas imposibles o un topónimo que no existe son un destino no válido', async () => {
    const { servicio } = preparar(null);
    const origen = { tipo: 'coordenadas' as const, latitud: 39.98, longitud: -0.05 };

    await expect(
      servicio.calcularRuta('tok', { origen, destino: { tipo: 'coordenadas', latitud: 123, longitud: 0 }, modo: 'COCHE' }),
    ).rejects.toThrow(InvalidDestinationException);
    await expect(
      servicio.calcularRuta('tok', { origen, destino: { tipo: 'toponimo', toponimo: 'Qwzxkv' }, modo: 'COCHE' }),
    ).rejects.toThrow(InvalidDestinationException);
  });
});
