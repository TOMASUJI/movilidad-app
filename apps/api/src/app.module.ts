// Es la raíz, arranca todos los módulos y activa el filtro de errores para toddas las URL



import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ExcepcionesDominioFilter } from './comun/http/excepciones-dominio.filter.js';
import { PrismaModule } from './comun/prisma.module.js';
import { LugaresModule } from './lugares/lugares.module.js';
import { PreferenciasModule } from './preferencias/preferencias.module.js';
import { ProcesosModule } from './procesos/procesos.module.js';
import { RutasModule } from './rutas/rutas.module.js';
import { UsuariosModule } from './usuarios/usuarios.module.js';
import { VehiculosModule } from './vehiculos/vehiculos.module.js';

@Module({
  // Cada módulo junta un controlador con su servicio y sus adaptadores
  imports: [PrismaModule, ProcesosModule, UsuariosModule, VehiculosModule, LugaresModule, RutasModule, PreferenciasModule],
  controllers: [AppController],
  // APP_FILTER: el filtro de excepciones se aplica a todos los controladores
  providers: [AppService, { provide: APP_FILTER, useClass: ExcepcionesDominioFilter }],
})
export class AppModule {}
