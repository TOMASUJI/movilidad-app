import { Coste } from "../../domain/coste.js";
import { SolicitudCosteRuta } from "../../domain/ruta.js";

export interface EstrategiaCoste {
  calcular(ruta: SolicitudCosteRuta): Promise<Coste>;
}
