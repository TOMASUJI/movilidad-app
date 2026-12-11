import { PreciosCombustible } from "../../../precios/application/ports/precios-combustible.js";
import { Coste } from "../../domain/coste.js";
import { SolicitudCosteRuta } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";

export class CosteCombustion implements EstrategiaCoste{
  // Le pasamos el puerto de precios y el consumo del vehiculo
  // para que pueda calcular el coste del combustible
  constructor(readonly precios: PreciosCombustible) {}


  calcular(solicitud: SolicitudCosteRuta): Promise<Coste> {
    throw new Error("No implementado (HU16)");
  }

}
