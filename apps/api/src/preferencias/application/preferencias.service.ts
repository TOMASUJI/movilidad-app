// Servicio de preferencias del usuario: casos de uso de HU28 (vehículo por defecto) y HU29 (tipo de ruta por defecto).
// Las preferencias se guardan como columnas en la tabla usuarios, a través del UsuarioRepository.

import type { TipoRuta } from '../../rutas/domain/ruta.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { UsuarioRepository } from '../../usuarios/application/ports/usuario.repository.js';
import type { Usuario } from '../../usuarios/domain/usuario.js';
import type { VehiculoRepository } from '../../vehiculos/application/ports/vehiculo.repository.js';
import { VehicleNotRegisteredException } from '../../vehiculos/domain/excepciones.js';
import { InvalidRouteTypeException, NoVehicleSelectedException } from '../../rutas/domain/excepciones.js';


const TIPOS_RUTA_VALIDOS: readonly string[] = ['RAPIDA', 'CORTA', 'ECONOMICA', 'ECOLOGICA'];
export class PreferenciasService {
  constructor(
    private readonly sesion: SesionService,          // El "portero": quién es el usuario del token
    private readonly usuarios: UsuarioRepository,    // Para guardar las preferencias
    private readonly vehiculos: VehiculoRepository,  // HU28: comprobar que el vehículo es del usuario
  ) {}

  // HU28: fija el vehículo que se usará al calcular rutas si no se elige otro
  async establecerVehiculoPorDefecto(token: string, idVehiculo: string): Promise<Usuario> {
        const usuario = await this.sesion.usuarioDeSesion(token);   // 1. ¿quién es? (sin sesión → NotLoggedInUserException)
    const vehiculo = await this.vehiculos.buscarPorId(idVehiculo);

    // 2. El vehículo tiene que existir y ser suyo
    if (!vehiculo || vehiculo.idUsuario !== usuario.id) {
      throw new VehicleNotRegisteredException();
    }

    // 3. Guardamos la preferencia: el mismo usuario con idVehiculoDefecto cambiado
    return this.usuarios.actualizar({ ...usuario, idVehiculoDefecto: vehiculo.id });
  }

  // HU29: fija el tipo de ruta (rápida, corta, económica o ecológica) por defecto
  async establecerTipoRutaPorDefecto(token: string, tipo: TipoRuta): Promise<Usuario> {
    const usuario = await this.sesion.usuarioDeSesion(token);

    if (typeof tipo !== 'string' || !TIPOS_RUTA_VALIDOS.includes(tipo)) {
      throw new InvalidRouteTypeException();
    }

    if (tipo === 'ECONOMICA' && !usuario.idVehiculoDefecto) {
      throw new NoVehicleSelectedException();
    }

    return this.usuarios.actualizar({ ...usuario, tipoRutaDefecto: tipo });
  }
}
