// Cada método es una URL que llama a un servicio que ya existía


import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common';
import { Token } from '../comun/http/token.decorator.js';
import { VehiculosService } from './application/vehiculos.service.js';
import type { CambiosVehiculo, DatosVehiculo, Vehiculo } from './domain/vehiculo.js';

@Controller('vehiculos')
export class VehiculosController {
  constructor(@Inject(VehiculosService) private readonly vehiculos: VehiculosService) {}

  // HU12: GET /api/vehiculos
  @Get()
  listar(@Token() token: string): Promise<Vehiculo[]> {
    return this.vehiculos.listar(token);
  }

  // HU11: POST /api/vehiculos
  @Post()
  darAlta(@Token() token: string, @Body() datos: DatosVehiculo): Promise<Vehiculo> {
    return this.vehiculos.darAlta(token, datos);
  }

  // HU14: PATCH /api/vehiculos/:id
  @Patch(':id')
  modificar(@Token() token: string, @Param('id') id: string, @Body() cambios: CambiosVehiculo): Promise<Vehiculo> { // @param lee el trozo de la url que va después de /vehiculos/: DELETE /api/vehiculos/bb73d645-…   →   id = 'bb73d645-…'
    return this.vehiculos.modificarVehiculo(token, id, cambios);
  }

  // HU13: DELETE /api/vehiculos/:id
  @Delete(':id')
  @HttpCode(204)
  eliminar(@Token() token: string, @Param('id') id: string): Promise<void> {
    return this.vehiculos.eliminarVehiculo(token, id);
  }
}
