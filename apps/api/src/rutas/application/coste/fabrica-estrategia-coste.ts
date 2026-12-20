import type { PreciosCombustible } from '../../../precios/application/ports/precios-combustible.js';
import type { PreciosElectricidad } from '../../../precios/application/ports/precios-electricidad.js';
import type { Vehiculo } from '../../../vehiculos/domain/vehiculo.js';
import { NoVehicleSelectedException } from '../../domain/excepciones.js';
import type { ModoTransporte } from '../../domain/ruta.js';
import { CosteCalorias } from './coste-calorias.js';
import { CosteCombustion } from './coste-combustion.js';
import { CosteElectrico } from './coste-electrico.js';
import type { EstrategiaCoste } from './estrategia-coste.js';
import { Vehiculo } from "../../../vehiculos/domain/vehiculo.js";
import { ModoTransporte } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";


export class FabricaEstrategiaCoste {
  constructor(
    private readonly preciosCombustible: PreciosCombustible,
    private readonly preciosElectricidad: PreciosElectricidad,
  ) {}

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
