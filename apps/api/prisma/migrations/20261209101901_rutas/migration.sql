-- CreateEnum
CREATE TYPE "ModoTransporte" AS ENUM ('COCHE', 'A_PIE', 'BICICLETA');

-- CreateTable
CREATE TABLE "rutas" (
    "id" UUID NOT NULL,
    "id_usuario" UUID NOT NULL,
    "id_origen" UUID NOT NULL,
    "id_destino" UUID NOT NULL,
    "id_vehiculo" UUID,
    "tipo" VARCHAR(30) NOT NULL,
    "modo_transporte" "ModoTransporte" NOT NULL,
    "distancia_km" DOUBLE PRECISION NOT NULL,
    "duracion_minutos" INTEGER NOT NULL,
    "coste" DOUBLE PRECISION,
    "trayecto" JSONB NOT NULL,

    CONSTRAINT "rutas_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "rutas" ADD CONSTRAINT "rutas_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rutas" ADD CONSTRAINT "rutas_id_origen_fkey" FOREIGN KEY ("id_origen") REFERENCES "lugares"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rutas" ADD CONSTRAINT "rutas_id_destino_fkey" FOREIGN KEY ("id_destino") REFERENCES "lugares"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rutas" ADD CONSTRAINT "rutas_id_vehiculo_fkey" FOREIGN KEY ("id_vehiculo") REFERENCES "vehiculos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
