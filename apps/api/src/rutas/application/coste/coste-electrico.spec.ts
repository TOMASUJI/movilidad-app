import { describe, expect, it, vi } from 'vitest';
import { CosteElectrico } from './coste-electrico.js';
import type { PreciosElectricidad } from '../../../precios/application/ports/precios-electricidad.js';
import type { SolicitudCosteRuta } from '../../domain/ruta.js';
import type { Vehiculo } from '../../../vehiculos/domain/vehiculo.js';

const solicitud: SolicitudCosteRuta = {
  distanciaKm: 100,
  duracionMinutos: 60,
  modo: 'COCHE',
};

const vehiculoElectrico: Vehiculo = {
  id: '00000000-0000-4000-8000-000000000001',
  idUsuario: '00000000-0000-4000-8000-000000000002',
  matricula: '5678DEF',
  marca: 'Toyota',
  modelo: 'Yaris',
  motor: 'Eléctrico',
  tipoMotor: 'ELECTRICO',
  consumo: 15,
  favorito: false,
};

describe('CosteElectrico', () => {
  it('calcula electricidad: 100 km, 15 kWh/100 km y 0,20 €/kWh = 3 €', async () => {
    const precios: PreciosElectricidad = {
      precioMedio: vi.fn().mockResolvedValue({
        fecha: '2026-12-13',
        eurosPorKwh: 0.2,
        horas: 24,
      }),
    };
    // @ts-expect-error La estrategia recibirá el vehículo seleccionado en el contrato de HU16.
    const estrategia = new CosteElectrico(precios, vehiculoElectrico);

    await expect(estrategia.calcular(solicitud)).resolves.toMatchObject({
      valor: 3,
      unidad: 'EUR',
      tipo: 'ELECTRICIDAD',
      precioMWh: 200,
    });
  });
});
