// Crea un único registro de procesos para toda la API

import { Global, Module } from '@nestjs/common';
import { REGISTRO_PROCESOS } from './application/ports/registro-procesos.js';
import { MemoriaRegistroProcesos } from './infrastructure/memoria-registro-procesos.js';

// Global: usuarios, vehículos y lugares lo usan para no borrar algo que está en uso
@Global()
@Module({
  providers: [{ provide: REGISTRO_PROCESOS, useFactory: () => new MemoriaRegistroProcesos() }],
  exports: [REGISTRO_PROCESOS],
})
export class ProcesosModule {}
