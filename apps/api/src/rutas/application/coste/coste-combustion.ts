import type { PreciosCombustible, TipoCombustible } from '../../../precios/application/ports/precios-combustible.js';
import type { Vehiculo } from '../../../vehiculos/domain/vehiculo.js';
import type { Coste } from '../../domain/coste.js';
import type { SolicitudCosteRuta } from '../../domain/ruta.js';
import type { EstrategiaCoste } from './estrategia-coste.js';

export class CosteCombustion implements EstrategiaCoste {
  // Le pasamos el puerto de precios y el consumo del vehiculo
  // para que pueda calcular el coste del combustible
  constructor(
    private readonly precios: PreciosCombustible,
    private readonly vehiculo: Vehiculo,
  ) {}

  async calcular(solicitud: SolicitudCosteRuta): Promise<Coste> {
    const combustible: TipoCombustible =
      this.vehiculo.tipoMotor === 'DIESEL' ? 'gasoleoA' : 'gasolina95';
    const precio = await this.precios.precioMedio(combustible);
    const valor = (solicitud.distanciaKm / 100) * this.vehiculo.consumo * precio.eurosPorLitro;

    return {
      valor: Math.round(valor * 100) / 100,
      unidad: 'EUR',
      tipo: 'COMBUSTIBLE',
      precioPorLitro: precio.eurosPorLitro,
    };
  }
}
