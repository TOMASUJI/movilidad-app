CREATE TABLE "estados_usuario" (
    "id_usuario" UUID NOT NULL,
    "datos" JSONB NOT NULL,

    CONSTRAINT "estados_usuario_pkey" PRIMARY KEY ("id_usuario")
);

ALTER TABLE "estados_usuario"
ADD CONSTRAINT "estados_usuario_id_usuario_fkey"
FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id")
ON DELETE CASCADE ON UPDATE CASCADE;