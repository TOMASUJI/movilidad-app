// Archivo con el montaje de la arquitectura hexagonal. Aquí se decide qué adaptador va detrás de cada puerto

// USUARIO_REPOSITORY (puerto) --->  PrismaUsuarioRepository (adaptador)
// CIFRADOR_CONTRASENAS        --->  Argon2Cifrador


import { Module } from '@nestjs/common';
import type { PrismaClient } from '../generated/prisma/client.js';
import { PRISMA } from '../comun/prisma.module.js';
import { REGISTRO_PROCESOS, type RegistroProcesos } from '../procesos/application/ports/registro-procesos.js';
import { CIFRADOR_CONTRASENAS, type CifradorContrasenas } from './application/ports/cifrador-contrasenas.js';
import { SESION_REPOSITORY, type SesionRepository } from './application/ports/sesion.repository.js';
import { USUARIO_REPOSITORY, type UsuarioRepository } from './application/ports/usuario.repository.js';
import { SesionService } from './application/sesion.service.js';
import { UsuariosService } from './application/usuarios.service.js';
import { Argon2Cifrador } from './infrastructure/argon2-cifrador.js';
import { PrismaSesionRepository } from './infrastructure/prisma-sesion.repository.js';
import { PrismaUsuarioRepository } from './infrastructure/prisma-usuario.repository.js';
import { UsuariosController } from './usuarios.controller.js';

@Module({
  controllers: [UsuariosController],
  providers: [
    // Puerto → adaptador: quien pida USUARIO_REPOSITORY recibe un PrismaUsuarioRepository
    { provide: USUARIO_REPOSITORY, useFactory: (prisma: PrismaClient) => new PrismaUsuarioRepository(prisma), inject: [PRISMA] },
    { provide: SESION_REPOSITORY, useFactory: (prisma: PrismaClient) => new PrismaSesionRepository(prisma), inject: [PRISMA] },
    { provide: CIFRADOR_CONTRASENAS, useFactory: () => new Argon2Cifrador() },
    {
      provide: SesionService,
      useFactory: (usuarios: UsuarioRepository, sesiones: SesionRepository, cifrador: CifradorContrasenas, procesos: RegistroProcesos) =>
        new SesionService(usuarios, sesiones, cifrador, procesos),
      inject: [USUARIO_REPOSITORY, SESION_REPOSITORY, CIFRADOR_CONTRASENAS, REGISTRO_PROCESOS],
    },
    {
      provide: UsuariosService,
      useFactory: (usuarios: UsuarioRepository, cifrador: CifradorContrasenas, sesion: SesionService) =>
        new UsuariosService(usuarios, cifrador, sesion),
      inject: [USUARIO_REPOSITORY, CIFRADOR_CONTRASENAS, SesionService],
    },
  ],
  // Los demás módulos necesitan saber quién tiene la sesión y leer usuarios
  exports: [SesionService, USUARIO_REPOSITORY],
})
export class UsuariosModule {}
