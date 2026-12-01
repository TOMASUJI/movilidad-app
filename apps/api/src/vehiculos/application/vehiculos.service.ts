

// ###### BLOQUE 1 ######
// Imports

import type { CambiosVehiculo, DatosVehiculo, Vehiculo, TipoMotor } from '../domain/vehiculo.js';
import type { VehiculoRepository } from './ports/vehiculo.repository.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { RegistroProcesos } from '../../procesos/application/ports/registro-procesos.js';
import { EngineTypeInvalidException, FuelConsumptionInvalidException, LicensePlateChangeException, NoVehiclesRegisteredException, VehicleCurrentlyUsingException, CarModelMissingException } from '../domain/excepciones.js';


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
    const usuario = await this.sesion.usuarioDeSesion(token);
    const vehiculo = await this.vehiculos.buscarPorId(idVehiculo);

    if (!vehiculo || vehiculo.idUsuario !== usuario.id) {
      throw new Error('Vehículo no encontrado.');
    }

    if (await this.procesos.vehiculoEnUso(idVehiculo)) {
      throw new VehicleCurrentlyUsingException();
    }

    if (cambios.matricula !== undefined) {
      throw new LicensePlateChangeException();
    }

    if (cambios.consumo !== undefined && !this.esConsumoValido(cambios.consumo)) {
      throw new FuelConsumptionInvalidException();
    }

    if (cambios.tipoMotor !== undefined && !this.esTipoMotorValido(cambios.tipoMotor)) {
      throw new EngineTypeInvalidException();
    }

    if (cambios.modelo !== undefined && !this.esModeloValido(cambios.modelo)) {
      throw new CarModelMissingException();
    }

    const vehiculoActualizado: Vehiculo = {
      ...vehiculo,
      marca: cambios.marca ?? vehiculo.marca,
      modelo: cambios.modelo ?? vehiculo.modelo,
      motor: cambios.motor ?? vehiculo.motor,
      tipoMotor: cambios.tipoMotor ?? vehiculo.tipoMotor,
      consumo: cambios.consumo ?? vehiculo.consumo,
    };

    return this.vehiculos.actualizar(vehiculoActualizado);
  }

  private esConsumoValido(consumo: number): boolean {
    return typeof consumo === 'number' && Number.isFinite(consumo) && consumo > 0;
  }

  private esTipoMotorValido(tipoMotor: string): boolean {
    const tiposValidos: readonly TipoMotor[] = ['GASOLINA', 'DIESEL', 'ELECTRICO', 'HIBRIDO'];
    return tiposValidos.includes(tipoMotor as TipoMotor);
  }

  private esModeloValido(modelo: string): boolean {
    return typeof modelo === 'string' && modelo.trim().length > 0;
  }

  private esMarcaValida(marca: string): boolean {
    return typeof marca === 'string' && marca.trim().length > 0;
  }


  // HU26: marca un vehículo del usuario logueado como favorito
  async marcarFavorito(token: string, idVehiculo: string): Promise<Vehiculo> {
    throw new Error('No implementado (HU26)');
  }

}
