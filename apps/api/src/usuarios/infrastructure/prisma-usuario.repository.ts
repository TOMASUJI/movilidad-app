// Adaptador del puerto UsuarioRepository: guarda y lee usuarios en PostgreSQL usando Prisma.

//###### BLOQUE 1 ######
// Imports

import type { PrismaClient } from '../../generated/prisma/client.js'; // El cliente que genera Prisma a partir de schema.prisma
import type { Usuario } from '../domain/usuario.js';
import type { UsuarioRepository} from '../application/ports/usuario.repository.js'  // El puerto (la interfaz) que vamos a implementar

// ###### BLOQUE 2 ######
// La clase

export class PrismaUsuarioRepository implements UsuarioRepository{

  constructor(private readonly prisma: PrismaClient){}               // Recibe la conexión ya abierta

  // ###### BLOQUE 3 ######
  async guardar(correo: string, contrasenaCifrada: string): Promise<Usuario> {
    return this.prisma.usuario.create({
      data: { correo, contrasenaCifrada },   // id, nombre, teléfono… los pone la base de datos
    });
  }

  async buscarPorCorreo(correo: string): Promise<Usuario | null> {
    return this.prisma.usuario.findUnique({ where: { correo } });
  }

  async buscarPorId(id: string): Promise<Usuario | null> {
    return this.prisma.usuario.findUnique({ where: { id } });
  }

  async actualizar(usuario: Usuario): Promise<Usuario>{
    return this.prisma.usuario.update({
      where: { id: usuario.id },                  // Qué usuario
      data: {                                     // Qué campos se guardan
        correo: usuario.correo,
        nombre: usuario.nombre,
        telefono: usuario.telefono,
        ciudad: usuario.ciudad,
        idVehiculoDefecto: usuario.idVehiculoDefecto,
        modoDefecto: usuario.modoDefecto,
        tipoRutaDefecto: usuario.tipoRutaDefecto,
      },
    });
  }

  async eliminar(id: string): Promise<void>{
    await this.prisma.usuario.delete({ where: { id } });
  }
}

