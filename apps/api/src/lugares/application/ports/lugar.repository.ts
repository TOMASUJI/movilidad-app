// Puerto (interfaz) para guardar y leer lugares de interés.
// Dice QUÉ se puede hacer; CÓMO (Prisma + PostgreSQL) lo decide su adaptador.
// No sabe nada de sesiones ni tokens: eso lo resuelve el servicio antes de llamarlo.

import type { Coordenadas, DatosLugar, Lugar } from '../../domain/lugar.js';

export interface LugarRepository {
  guardar(idUsuario: string, datos: DatosLugar): Promise<Lugar>;   // HU06 y HU07: dar de alta
  listarDeUsuario(idUsuario: string): Promise<Lugar[]>;             // HU08: sus lugares
  buscarPorCoordenada(idUsuario: string, coordenada: Coordenadas): Promise<Lugar | null>;
  buscarPorId(id: string): Promise<Lugar | null>;                   // HU09 y HU10
  usadoEnRutaGuardada(idLugar: string): Promise<boolean>;           // HU09
  actualizar(lugar: Lugar): Promise<Lugar>;                         // HU10 (alias) y HU25 (favorito)
  eliminar(id: string): Promise<void>;                              // HU09
}

export const LUGAR_REPOSITORY = Symbol('LUGAR_REPOSITORY');   // La "llave" para que NestJS lo inyecte

