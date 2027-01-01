import { Body, Controller, Inject, Put } from '@nestjs/common';
import { Token } from '../comun/http/token.decorator.js';
import type { TipoRuta } from '../rutas/domain/ruta.js';
import type { Usuario } from '../usuarios/domain/usuario.js';
import { PreferenciasService } from './application/preferencias.service.js';

@Controller('preferencias')
export class PreferenciasController {
  constructor(@Inject(PreferenciasService) private readonly preferencias: PreferenciasService) {}

  // HU28: PUT /api/preferencias/vehiculo
  @Put('vehiculo')
  async vehiculo(@Token() token: string, @Body() datos: { idVehiculo: string }): Promise<{ idVehiculoDefecto: string | null }> {
    const usuario: Usuario = await this.preferencias.establecerVehiculoPorDefecto(token, datos.idVehiculo);
    return { idVehiculoDefecto: usuario.idVehiculoDefecto };
  }

  // HU29: PUT /api/preferencias/tipo-ruta
  @Put('tipo-ruta')
  async tipoRuta(@Token() token: string, @Body() datos: { tipo: TipoRuta }): Promise<{ tipoRutaDefecto: TipoRuta | null }> {
    const usuario = await this.preferencias.establecerTipoRutaPorDefecto(token, datos.tipo);
    return { tipoRutaDefecto: usuario.tipoRutaDefecto };
  }
}
