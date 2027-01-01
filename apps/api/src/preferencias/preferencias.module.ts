import { Module } from '@nestjs/common';
import { SesionService } from '../usuarios/application/sesion.service.js';
import { USUARIO_REPOSITORY, type UsuarioRepository } from '../usuarios/application/ports/usuario.repository.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { VEHICULO_REPOSITORY, type VehiculoRepository } from '../vehiculos/application/ports/vehiculo.repository.js';
import { VehiculosModule } from '../vehiculos/vehiculos.module.js';
import { PreferenciasService } from './application/preferencias.service.js';
import { PreferenciasController } from './preferencias.controller.js';

@Module({
  controllers: [PreferenciasController],
  imports: [UsuariosModule, VehiculosModule],
  providers: [
    {
      provide: PreferenciasService,
      useFactory: (sesion: SesionService, usuarios: UsuarioRepository, vehiculos: VehiculoRepository) =>
        new PreferenciasService(sesion, usuarios, vehiculos),
      inject: [SesionService, USUARIO_REPOSITORY, VEHICULO_REPOSITORY],
    },
  ],
})
export class PreferenciasModule {}
