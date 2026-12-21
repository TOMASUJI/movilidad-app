ALTER TABLE "rutas" ADD COLUMN "orden" SERIAL NOT NULL;

CREATE UNIQUE INDEX "rutas_orden_key" ON "rutas"("orden");