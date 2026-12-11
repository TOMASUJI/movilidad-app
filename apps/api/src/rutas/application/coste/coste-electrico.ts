import { PreciosElectricidad } from "../../../precios/application/ports/precios-electricidad.js";
import { Coste } from "../../domain/coste.js";
import { SolicitudCosteRuta } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";

export class CosteElectrico implements EstrategiaCoste{
  // Le pasamos el puerto de precios y el consumo del vehiculo
  // para que pueda calcular el coste de la electricidad
  constructor(readonly precios: PreciosElectricidad) {}



  calcular(ruta: SolicitudCosteRuta): Promise<Coste> {
    throw new Error("No implementado (HU16)");
  }

}
