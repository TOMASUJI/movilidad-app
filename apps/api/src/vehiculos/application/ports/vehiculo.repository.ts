// Puerto (interfaz) para guardar y leer vehículos.
// Dice QUÉ se puede hacer con los vehículos; CÓMO (Prisma + PostgreSQL) lo decide su adaptador.
// No sabe nada de sesiones ni tokens: eso lo resuelve el servicio antes de llamarlo.

import type { DatosVehiculo, Vehiculo } from "../../domain/vehiculo.js";

export interface VehiculoRepository {
   // HU11 · alta
  guardar(idUsuario: string, datos: DatosVehiculo): Promise<Vehiculo>;

  buscarPorMatricula(idUsuario: string, matricula: string): Promise<Vehiculo | null>;

  // HU12 · listar
  listarDeUsuario(idUsuario: string): Promise<Vehiculo[]>;

  buscarPorId(id: string): Promise<Vehiculo | null>;

  actualizar(vehiculo: Vehiculo): Promise<Vehiculo>;

  eliminar(id: string): Promise<void>;

}

export const VEHICULO_REPOSITORY = Symbol('VEHICULO_REPOSITORY');
