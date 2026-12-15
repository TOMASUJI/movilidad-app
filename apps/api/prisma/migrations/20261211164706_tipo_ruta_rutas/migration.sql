/*
  Warnings:

  - Changed the type of `tipo` on the `rutas` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "TipoRuta" AS ENUM ('RAPIDA', 'CORTA', 'ECONOMICA', 'ECOLOGICA');

-- AlterTable
ALTER TABLE "rutas" DROP COLUMN "tipo",
ADD COLUMN     "tipo" "TipoRuta" NOT NULL;
