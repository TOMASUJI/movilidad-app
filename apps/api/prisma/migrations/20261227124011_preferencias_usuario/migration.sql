-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "id_vehiculo_defecto" UUID,
ADD COLUMN     "modo_defecto" "ModoTransporte",
ADD COLUMN     "tipo_ruta_defecto" "TipoRuta";

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_id_vehiculo_defecto_fkey" FOREIGN KEY ("id_vehiculo_defecto") REFERENCES "vehiculos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
