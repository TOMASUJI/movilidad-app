import e from "express";
import { Ruta, TipoMotor } from "../../generated/prisma/browser.js";
import { DatosRuta, RutaCalculada, SolicitudRuta } from "../domain/ruta.js";

export class RutasService {

  public calcularRuta(datos: SolicitudRuta): RutaCalculada {
    throw new Error("No implementado (HU15)");
  }

  private calcularCosteEuros(datosRutaCalculada:RutaCalculada ): number{
    throw new Error("No implementado (HU17)");
  }

  async guardarRuta(datos: DatosRuta): Promise<Ruta>{
    throw new Error("No implementado (HU22)")
  }

  async listarRutasUsuario(idUsuario: string): Promise<Ruta>{
    throw new Error("No implementado (HU23)")
  }

  async eliminarRuta(datos: DatosRuta): Promise<Ruta>{
    throw new Error("No implementado (HU24)")
  }
}
