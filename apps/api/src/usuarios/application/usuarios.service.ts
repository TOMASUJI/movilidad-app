// Servicio de usuarios: casos de uso de la cuenta (HU01 registrarse, HU03 modificar, HU05 eliminar).

// ###### BLOQUE 1 ######
// Imports
import type { DatosCuenta, Usuario } from '../domain/usuario.js';           // Las entidades del dominio
import type { CifradorContrasenas } from './ports/cifrador-contrasenas.js'; // Puerto: cifrar la contraseña al registrarse
import type { UsuarioRepository } from './ports/usuario.repository.js';     // Puerto: guardar, actualizar y borrar usuarios
import type { SesionService } from './sesion.service.js';                   // El "portero": quién es el usuario de un token
import { UserExistsAlreadyException, WrongModificationException } from '../domain/excepciones.js';


// ###### BLOQUE 2 ######
// La clase
export class UsuariosService {
  constructor(
    private readonly usuarios: UsuarioRepository,       // Para guardar, actualizar y borrar usuarios
    private readonly cifrador: CifradorContrasenas,     // Para cifrar la contraseña al registrarse (HU01)
    private readonly sesion: SesionService,             // Para saber quién está logueado (HU03 y HU05)
  ) {}

  // ###### BLOQUE 3 ######

  // HU01: Registra un usuario nuevo; si el correo ya existe, UserExistsAlreadyException
  async registrar(correo: string, contrasena: string): Promise<Usuario>{
    if (await this.usuarios.buscarPorCorreo(correo)) {        // 0. ¿ya existe ese correo?
      throw new UserExistsAlreadyException();
    }
    const cifrada = await this.cifrador.cifrar(contrasena);
    return this.usuarios.guardar(correo, cifrada);
  }

  // HU03: cambia los datos del usuario logueado; si un dato no es válido, WrongModificationException
  async modificar(token: string, datos: DatosCuenta): Promise<Usuario>{
    const usuario = await this.sesion.usuarioDeSesion(token);   // 1. ¿quién es? (sin sesión → excepción)
    if (datos.telefono !== undefined && !this.esTelefonoValido(datos.telefono)) {
      throw new WrongModificationException();                   // 2. teléfono mal → no se guarda nada
    }

    return this.usuarios.actualizar({ ...usuario, ...datos });  // 3. sus datos, con los cambios encima
  }

  // HU05: elimina la cuenta del usuario logueado; sin sesión, NotLoggedInUserException
  async eliminarCuenta(token: string): Promise<void>{
    const usuario = await this.sesion.usuarioDeSesion(token);   // 1. ¿quién es? (sin sesión → excepción)
    await this.usuarios.eliminar(usuario.id);                   // 2. borrar su cuenta
  }

    // Teléfono español: 9 dígitos, con o sin +34 delante; los espacios no cuentan
  private esTelefonoValido(telefono: string): boolean {
    return /^(\+34)?\d{9}$/.test(telefono.replace(/\s/g, ''));
  }
}
