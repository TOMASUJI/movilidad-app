// Prueba unitaria de BusquedaLugaresService con la sesión y el buscador simulados (mocks)
import { describe, expect, it, vi } from 'vitest';
import { BusquedaLugaresService } from './busqueda-lugares.service.js';
import type { BuscadorLugares } from './ports/buscador-lugares.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import { CoordinatesOutOfBoundsException } from '../domain/excepciones.js';

function preparar(nombre: string | null = 'Calle Mayor 12, Vila-real') {
  const sesion = { usuarioDeSesion: vi.fn().mockResolvedValue({ id: 'u1' }) } as unknown as SesionService;
  const buscador: BuscadorLugares = {
    sugerencias: vi.fn().mockResolvedValue([{ nombre: 'Castelló de la Plana', latitud: 39.98, longitud: -0.05 }]),
    nombreDe: vi.fn().mockResolvedValue(nombre),
  };
  return { servicio: new BusquedaLugaresService(sesion, buscador), buscador };
}

describe('BusquedaLugaresService', () => {
  it('con menos de 3 letras no gasta una búsqueda', async () => {
    const { servicio, buscador } = preparar();

    expect(await servicio.sugerencias('tok', 'ca')).toEqual([]);
    expect(buscador.sugerencias).not.toHaveBeenCalled();
  });

  it('pide las sugerencias del texto sin espacios de más', async () => {
    const { servicio, buscador } = preparar();

    const sugerencias = await servicio.sugerencias('tok', '  Castellón ');

    expect(buscador.sugerencias).toHaveBeenCalledWith('Castellón');
    expect(sugerencias[0].nombre).toBe('Castelló de la Plana');
  });

  it('da el nombre del punto, o sus coordenadas si no se sabe', async () => {
    expect(await preparar().servicio.nombreDe('tok', { latitud: 39.93, longitud: -0.1 })).toEqual({
      nombre: 'Calle Mayor 12, Vila-real',
      latitud: 39.93,
      longitud: -0.1,
    });
    expect((await preparar(null).servicio.nombreDe('tok', { latitud: 39.93, longitud: -0.1 })).nombre).toBe('39.93, -0.1');
  });

  it('rechaza coordenadas fuera de rango', async () => {
    await expect(preparar().servicio.nombreDe('tok', { latitud: 95, longitud: 0 })).rejects.toThrow(
      CoordinatesOutOfBoundsException,
    );
  });
});
