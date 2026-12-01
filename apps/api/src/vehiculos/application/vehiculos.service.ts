

// ###### BLOQUE 1 ######
// Imports

import type { CambiosVehiculo, DatosVehiculo, Vehiculo } from '../domain/vehiculo.js';
import type { VehiculoRepository } from './ports/vehiculo.repository.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { RegistroProcesos } from '../../procesos/application/ports/registro-procesos.js';
import { FavoriteLimitExceededException } from '../domain/excepciones.js';


// ###### BLOQUE 2 ###### La clase
export class VehiculosService {
  constructor(
    private readonly vehiculos: VehiculoRepository,   // Para guardar y leer vehículos
    private readonly sesion: SesionService,           // El "portero": quién es el usuario de un token
    private readonly procesos: RegistroProcesos,      // Para no borrar ni modificar un vehículo en uso (HU13, HU14)
  ) {}

  // ###### BLOQUE 3 ###### Casos de uso (cada historia implementa el suyo)

  // HU11: da de alta un vehículo del usuario logueado
  async darAlta(token: string, datos: DatosVehiculo): Promise<Vehiculo> {
    throw new Error('No implementado (HU11)');
  }

  // HU12: lista los vehículos del usuario logueado (favoritos primero)
  async listar(token: string): Promise<Vehiculo[]> {
    throw new Error('No implementado (HU12)');
  }

  // HU13: elimina un vehículo del usuario logueado si no está en uso
  async eliminarVehiculo(token: string, idVehiculo: string): Promise<void> {
    throw new Error('No implementado (HU13)');
  }

  // HU14: modifica los datos de un vehículo del usuario logueado
  async modificarVehiculo(token: string, idVehiculo: string, cambios: CambiosVehiculo): Promise<Vehiculo> {
    throw new Error('No implementado (HU14)');
  }

  // HU26: marca un vehículo del usuario logueado como favorito
  async marcarFavorito(token: string, idVehiculo: string): Promise<Vehiculo> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const vehiculo = await this.vehiculos.buscarPorId(idVehiculo);

    if (!vehiculo || vehiculo.idUsuario !== usuario.id) {
      throw new Error('Vehículo no encontrado');
    }

    // 3. Comprobar el límite máximo de 5 favoritos
    if (!vehiculo.favorito) {
      const vehiculosUsuario = await this.vehiculos.listarDeUsuario(usuario.id);
      const totalFavoritos = vehiculosUsuario.filter((v) => v.favorito).length;

      if (totalFavoritos >= 5) {
        throw new FavoriteLimitExceededException();
      }
    }

    // 4. Actualizar el estado a favorito (cubre EV26.1)
    return this.vehiculos.actualizar({...vehiculo, favorito: true });
  }

}
