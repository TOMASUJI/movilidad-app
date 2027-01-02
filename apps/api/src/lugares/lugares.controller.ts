// Igual que los demás controllers, peculiaridad:
/*
Se usa la misma URL para las dos formas de dar de alta

POST /api/lugares  { "toponimo": "Castellón" }              → darAltaPorToponimo   (HU07)
POST /api/lugares  { "latitud": 39.98, "longitud": -0.05 }  → darAltaPorCoordenadas (HU06)

*/

import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { Token } from '../comun/http/token.decorator.js';
import { BusquedaLugaresService } from './application/busqueda-lugares.service.js';
import { LugaresService } from './application/lugares.service.js';
import type { DatosLugar, Lugar } from './domain/lugar.js';

// El alta admite un topónimo ("Castellón") o unas coordenadas (con su nombre, si la web lo sabe)
type NuevoLugar = { toponimo: string } | { latitud: number; longitud: number; nombre?: string };

@Controller('lugares')
export class LugaresController {
  constructor(
    @Inject(LugaresService) private readonly lugares: LugaresService,
    @Inject(BusquedaLugaresService) private readonly busqueda: BusquedaLugaresService,
  ) {}

  // Buscador con sugerencias, sin guardar nada: GET /api/lugares/buscar?texto=castell
  @Get('buscar')
  buscar(@Token() token: string, @Query('texto') texto: string): Promise<DatosLugar[]> {
    return this.busqueda.sugerencias(token, texto ?? '');
  }

  // Nombre del sitio tocado en el mapa: GET /api/lugares/nombre?latitud=39.98&longitud=-0.05
  @Get('nombre')
  nombre(@Token() token: string, @Query('latitud') latitud: string, @Query('longitud') longitud: string): Promise<DatosLugar> {
    return this.busqueda.nombreDe(token, { latitud: Number(latitud), longitud: Number(longitud) });
  }

  // HU08: GET /api/lugares
  @Get()
  listar(@Token() token: string): Promise<Lugar[]> {
    return this.lugares.listar(token);
  }

  // HU06 y HU07: POST /api/lugares
  @Post()
  darAlta(@Token() token: string, @Body() datos: NuevoLugar): Promise<Lugar> {
    return 'toponimo' in datos
      ? this.lugares.darAltaPorToponimo(token, datos.toponimo)
      : this.lugares.darAltaPorCoordenadas(token, { latitud: datos.latitud, longitud: datos.longitud }, datos.nombre);
  }

  // HU10: PATCH /api/lugares/:id/alias
  @Patch(':id/alias')
  asignarAlias(@Token() token: string, @Param('id') id: string, @Body() datos: { alias: string | null }): Promise<Lugar> {
    return this.lugares.asignarAlias(token, id, datos.alias);
  }

  // HU25: POST /api/lugares/:id/favorito
  @Post(':id/favorito')
  @HttpCode(200)
  marcarFavorito(@Token() token: string, @Param('id') id: string): Promise<Lugar> {
    return this.lugares.marcarFavorito(token, id);
  }

  // HU09: DELETE /api/lugares/:id
  @Delete(':id')
  @HttpCode(204)
  eliminar(@Token() token: string, @Param('id') id: string): Promise<void> {
    return this.lugares.eliminarLugar(token, id);
  }
}
