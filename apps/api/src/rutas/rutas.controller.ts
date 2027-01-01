import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { Token } from '../comun/http/token.decorator.js';
import { RutasService } from './application/rutas.service.js';
import type { Coste } from './domain/coste.js';
import type { DatosRuta, Ruta, RutaCalculada, SolicitudCosteRuta, SolicitudRuta, TipoRuta } from './domain/ruta.js';

// Calcular: origen, destino y modo; el tipo y el vehículo son opcionales (si faltan, los de por defecto)
interface PeticionCalculo extends SolicitudRuta {
  tipo?: TipoRuta;
  idVehiculo?: string;
}

interface PeticionCoste extends SolicitudCosteRuta {
  idVehiculo?: string;
}

@Controller('rutas')
export class RutasController {
  constructor(@Inject(RutasService) private readonly rutas: RutasService) {}

  // HU15, HU18-HU21 y HU29: POST /api/rutas/calcular
  @Post('calcular')
  @HttpCode(200)
  calcular(@Token() token: string, @Body() datos: PeticionCalculo): Promise<RutaCalculada> {
    const { tipo, idVehiculo, ...solicitud } = datos;
    return this.rutas.calcularRutaSegunPreferencia(token, solicitud, tipo, idVehiculo);
  }

  // HU16 y HU17: POST /api/rutas/coste → en coche, euros; a pie o en bici, calorías
  @Post('coste')
  @HttpCode(200)
  coste(@Token() token: string, @Body() datos: PeticionCoste): Promise<Coste> {
    const { idVehiculo, ...solicitud } = datos;
    return solicitud.modo === 'COCHE'
      ? this.rutas.calcularCoste(token, solicitud, idVehiculo ?? null)
      : this.rutas.calcularCalorias(token, solicitud);
  }

  // HU22: POST /api/rutas
  @Post()
  guardar(@Token() token: string, @Body() datos: DatosRuta): Promise<Ruta> {
    return this.rutas.guardarRuta(token, datos);
  }

  // HU23: GET /api/rutas
  @Get()
  listar(@Token() token: string): Promise<Ruta[]> {
    return this.rutas.listarRutasUsuario(token);
  }

  // HU24: DELETE /api/rutas/:id
  @Delete(':id')
  @HttpCode(204)
  eliminar(@Token() token: string, @Param('id') id: string): Promise<void> {
    return this.rutas.eliminarRuta(token, id);
  }

  // HU27: POST y DELETE /api/rutas/:id/favorito
  @Post(':id/favorito')
  @HttpCode(200)
  marcarFavorito(@Token() token: string, @Param('id') id: string): Promise<Ruta> {
    return this.rutas.marcarFavorito(token, id);
  }

  @Delete(':id/favorito')
  desmarcarFavorito(@Token() token: string, @Param('id') id: string): Promise<Ruta> {
    return this.rutas.desmarcarFavorito(token, id);
  }
}
