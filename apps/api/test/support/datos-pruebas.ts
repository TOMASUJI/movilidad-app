// Ayudas para preparar los GIVEN de las pruebas de aceptación.
// Meten datos DIRECTAMENTE en la base de datos con Prisma, sin pasar por los servicios,
// para que una prueba no dependa de que otras historias estén ya programadas.

// ###### BLOQUE 1 ###### Imports y vaciar la base de datos
import { randomUUID } from 'node:crypto';                                    // Generador de textos aleatorios únicos (para los tokens)
import type { ModoTransporte, PrismaClient, TipoMotor } from '../../src/generated/prisma/client.js';   // El cliente que generó Prisma con nuestro esquema

// Deja las tablas vacías. Se llama antes de CADA prueba, para que todas empiecen igual.

export async function vaciarBaseDatos(prisma: PrismaClient): Promise<void> {
  await prisma.ruta.deleteMany();
  await prisma.lugar.deleteMany();         // Primero las tablas que dependen de usuarios…
  await prisma.vehiculo.deleteMany();
  await prisma.sesion.deleteMany();
  await prisma.usuario.deleteMany();       // …y al final los usuarios
}

// ###### BLOQUE 2 ###### Crear un usuario
interface DatosUsuarioPrueba {
  correo: string;
  contrasenaCifrada?: string;   // Opcional: si la prueba no comprueba contraseñas, da igual cuál sea
  nombre?: string;
  telefono?: string;            // Opcional: lo necesita la HU03
}

// Mete un usuario en la tabla "usuarios" y lo devuelve (con el id que le ha puesto la base de datos)
export async function crearUsuario(prisma: PrismaClient, datos: DatosUsuarioPrueba) {
  return prisma.usuario.create({
    data: {
      correo: datos.correo,
      contrasenaCifrada: datos.contrasenaCifrada ?? 'hash-de-prueba',   // Si no se indica, un texto cualquiera
      nombre: datos.nombre ?? null,                                      // Si no se indica, sin nombre
      telefono: datos.telefono ?? null,                                  // Si no se indica, sin teléfono
    },
  });
}

// ###### BLOQUE 3 ###### Crear una sesión
// Mete una sesión para ese usuario y devuelve su token (la "pulsera" que la prueba usará en el WHEN)
export async function crearSesion(prisma: PrismaClient, idUsuario: string): Promise<string> {
  const sesion = await prisma.sesion.create({
    data: {
      token: randomUUID(),      // Un token aleatorio y único
      idUsuario,                // De quién es la sesión
    },
  });
  return sesion.token;
}

// ###### BLOQUE 4 ###### Crear un vehículo
interface DatosVehiculoPrueba {
  matricula: string;
  marca: string;
  modelo: string;
  motor: string;
  tipoMotor: TipoMotor;
  consumo: number;
  favorito?: boolean; // Opcional: si no se indica, no es favorito
}

// Mete un vehículo en la tabla "vehiculos" para ese usuario y lo devuelve (con su id)
export async function crearVehiculo(
  prisma: PrismaClient,
  idUsuario: string,
  datos: DatosVehiculoPrueba,
) {
  return prisma.vehiculo.create({
    data: {
      idUsuario,
      matricula: datos.matricula,
      modelo: datos.modelo,
      marca: datos.marca,
      motor: datos.motor,
      tipoMotor: datos.tipoMotor,
      consumo: datos.consumo,
      favorito: datos.favorito ?? false,
    },
  });
}

// ###### BLOQUE 5 ###### Crear un lugar de interés
interface DatosLugarPrueba {
  nombre: string;
  latitud: number;
  longitud: number;
  alias?: string;              // Opcional: solo lo necesita la HU10
  favorito?: boolean;          // Opcional: si no se indica, no es favorito
}

// Mete un lugar en la tabla "lugares" para ese usuario y lo devuelve (con su id)
export async function crearLugar(prisma: PrismaClient, idUsuario: string, datos: DatosLugarPrueba) {
  return prisma.lugar.create({
    data: {
      idUsuario,
      nombre: datos.nombre,
      latitud: datos.latitud,
      longitud: datos.longitud,
      alias: datos.alias ?? null,
      favorito: datos.favorito ?? false,
    },
  });
}

interface DatosRutaPrueba {
  idOrigen: string;
  idDestino: string;
  idVehiculo?: string;
  tipo: string;
  modo: ModoTransporte;
  distanciaKm: number;
  duracionMinutos: number;
  coste: number;
  trayecto: Array<[number, number]>;
}

export async function crearRuta(prisma: PrismaClient, idUsuario: string, datos: DatosRutaPrueba) {
  return prisma.ruta.create({
    data: {
      idUsuario,
      idOrigen: datos.idOrigen,
      idDestino: datos.idDestino,
      idVehiculo: datos.idVehiculo,
      tipo: datos.tipo,
      modo: datos.modo,
      distanciaKm: datos.distanciaKm,
      duracionMinutos: datos.duracionMinutos,
      coste: datos.coste,
      trayecto: datos.trayecto,
    },
  });
}
