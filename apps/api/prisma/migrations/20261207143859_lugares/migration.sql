-- CreateTable
CREATE TABLE "lugares" (
    "id" UUID NOT NULL,
    "id_usuario" UUID NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "latitud" DOUBLE PRECISION NOT NULL,
    "longitud" DOUBLE PRECISION NOT NULL,
    "alias" VARCHAR(30),
    "favorito" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "lugares_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "lugares" ADD CONSTRAINT "lugares_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
