import { Vehiculo } from "../../../vehiculos/domain/vehiculo.js";
import { ModoTransporte } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";

export interface FabricaEstrategiaCoste {

  crear(modo: ModoTransporte, vehiculo?: Vehiculo): EstrategiaCoste;
}
