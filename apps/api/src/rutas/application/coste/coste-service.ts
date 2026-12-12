import { Vehiculo } from "../../../vehiculos/domain/vehiculo.js";
import { Coste } from "../../domain/coste.js";
import { SolicitudCosteRuta } from "../../domain/ruta.js";

export class CosteService {
  async calcular(ruta: SolicitudCosteRuta, vehiculo?: Vehiculo,): Promise<Coste>{
    throw new Error("No implementado (HU16, HU17)");
  }

}
