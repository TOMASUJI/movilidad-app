import type { PreciosCombustible } from '../../../precios/application/ports/precios-combustible.js';
import { ProxyPreciosCombustible } from '../../../precios/application/proxy-precios-combustible.js';
import type { PreciosElectricidad } from '../../../precios/application/ports/precios-electricidad.js';
import { NoVehicleSelectedException } from '../../domain/excepciones.js';
import { CosteCalorias } from './coste-calorias.js';
import { CosteCombustion } from './coste-combustion.js';
import { CosteElectrico } from './coste-electrico.js';
import { Vehiculo } from "../../../vehiculos/domain/vehiculo.js";
import { ModoTransporte } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";


export class FabricaEstrategiaCoste {
  private readonly preciosCombustible: PreciosCombustible;

  constructor(
    preciosCombustible: PreciosCombustible,
    private readonly preciosElectricidad: PreciosElectricidad,
  ) {
    this.preciosCombustible = new ProxyPreciosCombustible(preciosCombustible);
  }

  crear(modo: ModoTransporte, vehiculo?: Vehiculo): EstrategiaCoste {
    if ( modo === 'A_PIE' || modo === 'BICICLETA') return new CosteCalorias;

    if (!vehiculo) {
      throw new NoVehicleSelectedException();
    }

    return vehiculo.tipoMotor === 'ELECTRICO'
      ? new CosteElectrico(this.preciosElectricidad, vehiculo)
      : new CosteCombustion(this.preciosCombustible, vehiculo);
  }
}
