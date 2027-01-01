// Cada método es una URL que llama a un servicio que ya existía

/*
POST   /api/usuarios          registrarse       (HU01)
POST   /api/usuarios/sesion   iniciar sesión    (HU02)  → { token }
DELETE /api/usuarios/sesion   cerrar sesión     (HU04)
GET    /api/usuarios/yo       mis datos
PATCH  /api/usuarios/yo       modificar datos   (HU03)
DELETE /api/usuarios/yo       eliminar cuenta   (HU05)
*/


import { Body, Controller, Delete, Get, HttpCode, Inject, Patch, Post } from '@nestjs/common';
import { Token } from '../comun/http/token.decorator.js';
import { SesionService } from './application/sesion.service.js';
import { UsuariosService } from './application/usuarios.service.js';
import type { DatosCuenta, Usuario } from './domain/usuario.js';

// Lo que se devuelve al frontend: el usuario SIN el hash de la contraseña
type UsuarioPublico = Omit<Usuario, 'contrasenaCifrada'>;

function sinContrasena({ contrasenaCifrada: _hash, ...resto }: Usuario): UsuarioPublico {
  return resto;
}

interface Credenciales {
  correo: string;
  contrasena: string;
}

@Controller('usuarios')
export class UsuariosController {
  constructor(
    @Inject(UsuariosService) private readonly usuarios: UsuariosService,
    @Inject(SesionService) private readonly sesiones: SesionService,
  ) {}

  // HU01: POST /api/usuarios
  @Post()
  async registrar(@Body() datos: Credenciales): Promise<UsuarioPublico> {
    return sinContrasena(await this.usuarios.registrar(datos.correo, datos.contrasena));
  }

  // HU02: POST /api/usuarios/sesion → { token }
  @Post('sesion')
  @HttpCode(200)
  async iniciarSesion(@Body() datos: Credenciales): Promise<{ token: string }> {
    const sesion = await this.sesiones.iniciarSesion(datos.correo, datos.contrasena);
    return { token: sesion.token };
  }

  // HU04: DELETE /api/usuarios/sesion
  @Delete('sesion')
  @HttpCode(204)
  cerrarSesion(@Token() token: string): Promise<void> {
    return this.sesiones.cerrarSesion(token);
  }

  // Datos del usuario con sesión: GET /api/usuarios/yo
  @Get('yo')
  async yo(@Token() token: string): Promise<UsuarioPublico> {
    return sinContrasena(await this.sesiones.usuarioDeSesion(token));
  }

  // HU03: PATCH /api/usuarios/yo
  @Patch('yo')
  async modificar(@Token() token: string, @Body() datos: DatosCuenta): Promise<UsuarioPublico> {
    return sinContrasena(await this.usuarios.modificar(token, datos));
  }

  // HU05: DELETE /api/usuarios/yo
  @Delete('yo')
  @HttpCode(204)
  eliminarCuenta(@Token() token: string): Promise<void> {
    return this.usuarios.eliminarCuenta(token);
  }
}
