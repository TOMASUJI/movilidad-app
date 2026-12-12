import { Vehiculo } from "../../../vehiculos/domain/vehiculo.js";
import { ModoTransporte } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";

export class FabricaEstrategiaCoste {

  crear(modo: ModoTransporte, vehiculo?: Vehiculo): EstrategiaCoste {
    throw new Error("No implementado (HU16, HU17)");
  }
}
