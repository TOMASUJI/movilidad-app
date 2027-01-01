// Crea una sola conexión a Postgres para toda la API, hasta ahora solo la creaban los test.


import { Global, Inject, Module, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// La "llave" con la que Nest inyecta el cliente de Prisma
export const PRISMA = Symbol('PRISMA');

// @Global: cualquier módulo puede pedir PRISMA sin importarlo. Hay un único cliente para toda la API.
@Global()
@Module({
  providers: [
    {
      provide: PRISMA,
      useFactory: () =>
        new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] }) }),
    },
  ],
  exports: [PRISMA],
})
export class PrismaModule implements OnModuleDestroy {
  constructor(@Inject(PRISMA) private readonly prisma: PrismaClient) {}

  // Al apagar la API, cierra la conexión con la base de datos
  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
