import { Vehiculo } from "../../../vehiculos/domain/vehiculo.js";
import { ModoTransporte } from "../../domain/ruta.js";
import { CosteCalorias } from "./coste-calorias.js";
import { EstrategiaCoste } from "./estrategia-coste.js";

export class FabricaEstrategiaCoste {

  crear(modo: ModoTransporte, vehiculo?: Vehiculo): EstrategiaCoste {
    if ( modo === 'A_PIE' || modo === 'BICICLETA') return new CosteCalorias;
    throw new Error('No implementado (HU16)');
  }
}
