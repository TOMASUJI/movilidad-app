// Servicio de sesión (casos de uso de HU02 y HU04) y "portero" del resto de historias.
// usuarioDeSesion, iniciarSesion y cerrarSesion implementados (HU05, HU02, HU04).

// ###### BLOQUE 1 ###### Imports y dependencias
import type { Sesion, Usuario } from '../domain/usuario.js';
import type { CifradorContrasenas } from './ports/cifrador-contrasenas.js';
import type { SesionRepository } from './ports/sesion.repository.js';
import type { UsuarioRepository } from './ports/usuario.repository.js';
import type { RegistroProcesos } from '../../procesos/application/ports/registro-procesos.js'; // Para saber si hay procesos en marcha (HU04)
import { InProgressProcessException, NotLoggedInUserException, WrongPasswordException } from '../domain/excepciones.js';
import { randomUUID } from 'node:crypto';

export class SesionService {
  constructor(
    private readonly usuarios: UsuarioRepository,       // Para buscar al usuario por su correo o id
    private readonly sesiones: SesionRepository,        // Para crear, buscar y borrar sesiones
    private readonly cifrador: CifradorContrasenas,     // Para comprobar la contraseña al iniciar sesión
    private readonly procesos: RegistroProcesos,        // Para no cerrar sesión con un proceso en marcha (HU04)
  ) {}

    // ###### BLOQUE 2 ###### Métodos (esqueleto: se implementarán en la iteración 1)

  // HU02: comprueba correo y contraseña; si son correctos, crea una sesión y la devuelve
  async iniciarSesion(correo: string, contrasena: string): Promise<Sesion> {
    const usuario = await this.usuarios.buscarPorCorreo(correo);

    if (
      !usuario ||
      !(await this.cifrador.comprobar(contrasena, usuario.contrasenaCifrada))
    ) {
      throw new WrongPasswordException();
    }

    return this.sesiones.guardar({
      token: randomUUID(),
      idUsuario: usuario.id,
      creadaEn: new Date(),
    });
  }

  // HU04: borra la sesión de ese token; si no existe, NotLoggedInUserException;
  //       si el usuario tiene un proceso en marcha, InProgressProcessException
  async cerrarSesion(token: string): Promise<void> {
    const usuario = await this.usuarioDeSesion(token);   // 1. ¿token válido? → NotLoggedInUserException
    if (await this.procesos.hayProcesoActivo(usuario.id)) {  // 2. ¿tiene un proceso en marcha?
      throw new InProgressProcessException();
    }
    await this.sesiones.eliminar(token);
  }

  // El "portero": devuelve el usuario de la sesión; si el token no es válido, NotLoggedInUserException
  async usuarioDeSesion(token: string): Promise<Usuario> {
    const sesion = await this.sesiones.buscarPorToken(token);   // 1. ¿existe esta "pulsera"?
    if (!sesion) {
      throw new NotLoggedInUserException();                     // 2. no → fuera
    }
    const usuario = await this.usuarios.buscarPorId(sesion.idUsuario);  // 3. ¿de quién es la pulsera?
    if (!usuario) {
      throw new NotLoggedInUserException();                             // 4. sesión de alguien que ya no existe
    }
    return usuario;
  }
}
