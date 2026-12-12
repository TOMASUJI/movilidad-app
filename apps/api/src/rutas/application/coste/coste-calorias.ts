import { Coste } from "../../domain/coste.js";
import { SolicitudCosteRuta } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";

export class CosteCalorias implements EstrategiaCoste{

  calcular(ruta: SolicitudCosteRuta): Promise<Coste> {
    throw new Error("No implementado (HU17)");
  }

}
