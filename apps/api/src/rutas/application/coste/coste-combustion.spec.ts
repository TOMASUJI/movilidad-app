import { describe, expect, it, vi } from 'vitest';
import { CosteCombustion } from './coste-combustion.js';
import type { PreciosCombustible } from '../../../precios/application/ports/precios-combustible.js';
import type { SolicitudCosteRuta } from '../../domain/ruta.js';
import type { Vehiculo } from '../../../vehiculos/domain/vehiculo.js';

const solicitud: SolicitudCosteRuta = {
  distanciaKm: 100,
  duracionMinutos: 60,
  modo: 'COCHE',
};

const vehiculoGasolina: Vehiculo = {
  id: '00000000-0000-4000-8000-000000000001',
  idUsuario: '00000000-0000-4000-8000-000000000002',
  matricula: '1234ABC',
  marca: 'Toyota',
  modelo: 'Yaris',
  motor: '1,5 L gasolina',
  tipoMotor: 'GASOLINA',
  consumo: 6,
  favorito: false,
};

describe('CosteCombustion', () => {
  it('calcula combustible: 100 km, 6 L/100 km y 1,50 €/L = 9 €', async () => {
    const precios: PreciosCombustible = {
      precioMedio: vi.fn().mockResolvedValue({
        combustible: 'gasolina95',
        idProvincia: '28',
        eurosPorLitro: 1.5,
        gasolineras: 4,
        fecha: '2026-12-13',
      }),
    };
    // @ts-expect-error La estrategia recibirá el vehículo seleccionado en el contrato de HU16.
    const estrategia = new CosteCombustion(precios, vehiculoGasolina);

    await expect(estrategia.calcular(solicitud)).resolves.toMatchObject({
      valor: 9,
      unidad: 'EUR',
      tipo: 'COMBUSTIBLE',
      precioPorLitro: 1.5,
    });
  });
});
