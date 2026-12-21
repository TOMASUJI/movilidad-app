import { Coste } from "../../domain/coste.js";
import { SolicitudCosteRuta } from "../../domain/ruta.js";
import { EstrategiaCoste } from "./estrategia-coste.js";
const MET: Record<'A_PIE' | 'BICICLETA', number> = {
  A_PIE: 4,        // valor del Compendium para caminar
  BICICLETA: 6.8,  // valor del Compendium para bici de ocio
}

// ponemos un peso de referencia de 70 para que la persona
// no ponga el peso porque puede ser un dato sensible
const PESO_REFERENCIA_KG = 70;
export class CosteCalorias implements EstrategiaCoste{

  async calcular(ruta: SolicitudCosteRuta): Promise<Coste> {
    const met = MET[ruta.modo as 'A_PIE' | 'BICICLETA'];
    const horas = ruta.duracionMinutos / 60;

    // caloriasQuemadas = MET * peso * horasRealizandoLaAcción
    return {
      valor: Math.round(met * PESO_REFERENCIA_KG * horas),
      unidad: 'kcal',
      tipo: 'CALORIAS'}
  }

}
