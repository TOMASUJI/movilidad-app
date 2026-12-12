-- DropForeignKey
ALTER TABLE "rutas" DROP CONSTRAINT "rutas_id_destino_fkey";

-- DropForeignKey
ALTER TABLE "rutas" DROP CONSTRAINT "rutas_id_origen_fkey";

-- AlterTable
ALTER TABLE "rutas" ADD COLUMN     "favorito" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "rutas" ADD CONSTRAINT "rutas_id_origen_fkey" FOREIGN KEY ("id_origen") REFERENCES "lugares"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rutas" ADD CONSTRAINT "rutas_id_destino_fkey" FOREIGN KEY ("id_destino") REFERENCES "lugares"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
