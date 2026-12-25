import { describe, expect, it, vi } from 'vitest';
import type { RutaCalculada } from '../domain/ruta.js';
import type { CalculadorRutas } from './ports/calculadora-rutas.js';
import { ProxyCalculadorRutas } from './proxy-calculador-rutas.js';
import { APIConnectionException } from '../domain/excepciones.js';

const casa = { latitud: 40.4469, longitud: -3.7037 };
const trabajo = { latitud: 40.4466, longitud: -3.6919 };
const ruta: RutaCalculada = {
  distanciaKm: 1.6,
  duracionMinutos: 5,
  trayecto: { type: 'LineString', coordinates: [[-3.7037, 40.4469], [-3.6919, 40.4466]] },
};

function calculadorFalso() {
  return {
    calcular: vi.fn<CalculadorRutas['calcular']>().mockResolvedValue(ruta),
    calcularAlternativas: vi.fn<CalculadorRutas['calcularAlternativas']>().mockResolvedValue([ruta]),
  };
}

describe('ProxyCalculadorRutas', () => {
  it('calcula una ruta en openrouteservice solo la primera vez', async () => {
    const falso = calculadorFalso();
    const proxy = new ProxyCalculadorRutas(falso);

    await proxy.calcular(casa, trabajo, 'COCHE');
    const segunda = await proxy.calcular(casa, trabajo, 'COCHE');

    expect(segunda).toEqual(ruta);
    expect(falso.calcular).toHaveBeenCalledTimes(1);
  });

  it('solo cuentan las coordenadas y el modo, no el resto de datos del lugar', async () => {
    const falso = calculadorFalso();
    const proxy = new ProxyCalculadorRutas(falso);
    const casaConNombre = { ...casa, nombre: 'Cuatro Caminos' };

    await proxy.calcular(casa, trabajo, 'COCHE');
    await proxy.calcular(casaConNombre, trabajo, 'COCHE');

    expect(falso.calcular).toHaveBeenCalledTimes(1);
  });

  it('pide otra ruta si cambia el modo de transporte', async () => {
    const falso = calculadorFalso();
    const proxy = new ProxyCalculadorRutas(falso);

    await proxy.calcular(casa, trabajo, 'COCHE');
    await proxy.calcular(casa, trabajo, 'A_PIE');

    expect(falso.calcular).toHaveBeenCalledTimes(2);
  });

  it('guarda las alternativas aparte de la ruta única', async () => {
    const falso = calculadorFalso();
    const proxy = new ProxyCalculadorRutas(falso);

    await proxy.calcular(casa, trabajo, 'COCHE');
    await proxy.calcularAlternativas(casa, trabajo, 'COCHE');
    await proxy.calcularAlternativas(casa, trabajo, 'COCHE');

    expect(falso.calcular).toHaveBeenCalledTimes(1);
    expect(falso.calcularAlternativas).toHaveBeenCalledTimes(1);
  });

  it('no guarda los errores: si openrouteservice falla, el siguiente intento vuelve a preguntar', async () => {
    const falso = calculadorFalso();
    falso.calcular.mockRejectedValueOnce(new APIConnectionException());
    const proxy = new ProxyCalculadorRutas(falso);

    await expect(proxy.calcular(casa, trabajo, 'COCHE')).rejects.toThrow(APIConnectionException);
    await expect(proxy.calcular(casa, trabajo, 'COCHE')).resolves.toEqual(ruta);
    expect(falso.calcular).toHaveBeenCalledTimes(2);
  });
});
