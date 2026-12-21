import type { PreciosElectricidad } from '../../../precios/application/ports/precios-electricidad.js';
import type { Vehiculo } from '../../../vehiculos/domain/vehiculo.js';
import type { Coste } from '../../domain/coste.js';
import type { SolicitudCosteRuta } from '../../domain/ruta.js';
import type { EstrategiaCoste } from './estrategia-coste.js';

export class CosteElectrico implements EstrategiaCoste {
  // Le pasamos el puerto de precios y el consumo del vehiculo
  // para que pueda calcular el coste de la electricidad
  constructor(
    private readonly precios: PreciosElectricidad,
    private readonly vehiculo: Vehiculo,
  ) {}

  async calcular(ruta: SolicitudCosteRuta): Promise<Coste> {
    const fecha = new Date().toISOString().slice(0, 10);
    const precio = await this.precios.precioMedio(fecha);
    const valor = (ruta.distanciaKm / 100) * this.vehiculo.consumo * precio.eurosPorKwh;

    return {
      valor: Math.round(valor * 100) / 100,
      unidad: 'EUR',
      tipo: 'ELECTRICIDAD',
      precioKwh: precio.eurosPorKwh,
    };
  }
}
