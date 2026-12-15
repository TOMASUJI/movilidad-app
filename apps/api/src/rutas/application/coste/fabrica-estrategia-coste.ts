import { PreciosCombustible } from "../../../precios/application/ports/precios-combustible.js";
import { PreciosElectricidad } from "../../../precios/application/ports/precios-electricidad.js";
import { Vehiculo } from "../../../vehiculos/domain/vehiculo.js";
import { ModoTransporte } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";

export class FabricaEstrategiaCoste {
  constructor(
    private readonly preciosCombustible: PreciosCombustible,
    private readonly preciosElectricidad: PreciosElectricidad, ) {}

  crear(modo: ModoTransporte, vehiculo?: Vehiculo): EstrategiaCoste {
    throw new Error("No implementado (HU16, HU17)");
  }
}
