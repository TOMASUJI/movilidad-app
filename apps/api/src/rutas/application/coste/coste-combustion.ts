import { Coste } from "../../domain/coste.js";
import { SolicitudCosteRuta } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";

export class CosteCombustion implements EstrategiaCoste{
  // Le pasamos el puerto de precios y el consumo del vehiculo
  // para que pueda calcular el coste del combustible
  constructor(readonly precios: PreciosCombustible, readonly consumoLitros100km: number) {}


  calcular(ruta: SolicitudCosteRuta): Promise<Coste> {
    throw new Error("No implementado (HU16)");
  }

}
