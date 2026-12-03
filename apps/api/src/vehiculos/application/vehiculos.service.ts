

// ###### BLOQUE 1 ######
// Imports

import type { CambiosVehiculo, DatosVehiculo, Vehiculo } from '../domain/vehiculo.js';
import type { VehiculoRepository } from './ports/vehiculo.repository.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { RegistroProcesos } from '../../procesos/application/ports/registro-procesos.js';
import { CarAlreadyAddedException, CarBrandMissingException, CarModelMissingException, FuelConsumptionInvalidException, LicensePlateInvalidException, NoVehiclesRegisteredException, VehicleCurrentlyUsingException } from '../domain/excepciones.js';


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
    const usuario = await this.sesion.usuarioDeSesion(token);
    const idUsuario = usuario.id

    // Verificamos si la matrícula sigue el reglamento español NNNNLLL (N- número, L- letra)
    // Aceptando solo consonantes sin la Q
    if (! this.esMatriculaValida(datos.matricula)){
      throw new LicensePlateInvalidException();
    }

    // Verificamos que el consumo no es negativo ni cero
    if (! this.esConsumoValido(datos.consumo)){
      throw new FuelConsumptionInvalidException();
    }

    // Verificamos si el modelo no se ha dejado vacío
    if (! this.esModeloValido(datos.modelo)){
      throw new CarModelMissingException();
    }

    // Verificamos si la marca no se ha dejado vacia
    if (! this.esMarcaValido(datos.marca)){
      throw new CarBrandMissingException();
    }

    if (await this.vehiculos.buscarPorMatricula(idUsuario, datos.matricula)) {
      throw new CarAlreadyAddedException();
    }

    return this.vehiculos.guardar(idUsuario, datos);

  }

  // HU12: lista los vehículos del usuario logueado (favoritos primero)
  async listar(token: string): Promise<Vehiculo[]> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const idUsuario = usuario.id;

    // Nos devuelve la lista de los vehiculos que tiene registrado el usuario
    const vehiculos = await this.vehiculos.listarDeUsuario(idUsuario);

    // Comprovamos que el usuario tenga vehiculos registrados
    if (vehiculos.length == 0){
      throw new NoVehiclesRegisteredException();
    }
    return vehiculos;
  }

  // HU13: elimina un vehículo del usuario logueado si no está en uso
  async eliminarVehiculo(token: string, idVehiculo: string): Promise<void> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const vehiculo = await this.vehiculos.buscarPorId(idVehiculo);

    if (!vehiculo || vehiculo.idUsuario !== usuario.id) {
      throw new Error('Vehículo no encontrado');
    }

    if (await this.procesos.vehiculoEnUso(idVehiculo)) {
      throw new VehicleCurrentlyUsingException();
    }

    await this.vehiculos.eliminar(idVehiculo);
  }

  // HU14: modifica los datos de un vehículo del usuario logueado
  async modificarVehiculo(token: string, idVehiculo: string, cambios: CambiosVehiculo): Promise<Vehiculo> {
    throw new Error('No implementado (HU14)');
  }

  // HU26: marca un vehículo del usuario logueado como favorito
  async marcarFavorito(token: string, idVehiculo: string): Promise<Vehiculo> {
    throw new Error('No implementado (HU26)');
  }


  private esMatriculaValida(matricula: string) : boolean {
    return /^\d{4}[BCDFGHJKLMNPRSTVWXYZ]{3}$/.test(matricula);
  }

  private esConsumoValido(consumo: number) : boolean{
      return consumo > 0;
  }

  private esMarcaValido(marca: string) : boolean {
      return marca != null && marca.trim() != '';
  }

  private esModeloValido(modelo: string) : boolean {
      return  modelo != null && modelo.trim() != '';
  }

}
