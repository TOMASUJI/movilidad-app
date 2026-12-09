import { RutaRepository } from "../application/ports/ruta.repository.js";
import { Ruta } from "../domain/ruta.js";

export class PrismaRutaRepository implements RutaRepository{
  guardar(idUsuario: string, datos: Ruta): Promise<Ruta> {
    throw new Error("No implementado (HU22)")
  }
  buscarPorId(idUsuario: string, id: string): Promise<Ruta | null> {
    throw new Error("Method not implemented.");
  }
  listarPorUsuario(idUsuario: string): Promise<Ruta[]> {
    throw new Error("No implementado (HU23)");
  }
  eliminarRuta(idUsuario: string, id: string): Promise<void> {
    throw new Error("No implementado (HU24)");
  }

}
