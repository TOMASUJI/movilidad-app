// Ayudas para preparar los GIVEN de las pruebas de aceptación.
// Meten datos DIRECTAMENTE en la base de datos con Prisma, sin pasar por los servicios,
// para que una prueba no dependa de que otras historias estén ya programadas.

// ###### BLOQUE 1 ###### Imports y vaciar la base de datos
import { randomUUID } from 'node:crypto';                                    // Generador de textos aleatorios únicos (para los tokens)
import type { PrismaClient, TipoMotor } from '../../src/generated/prisma/client.js';   // El cliente que generó Prisma con nuestro esquema
import type {
  LineaRuta,
  ModoTransporte,
  SolicitudCosteRuta,
  TipoRuta,
} from '../../src/rutas/domain/ruta.js';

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




// Hace de openrouteservice sin llamar a internet. Si se indica otra distancia,
// ajusta el tiempo proporcionalmente a la estimación habitual de 2,3 km en 9 min.
export function calculadorRutasFalso(distanciaKm = 2.3) {
  return {
        distanciaKm,
        duracionMinutos: Math.ceil((distanciaKm * 9) / 2.3)
  };
}

// Datos de ejemplo basados en cuatro gasolineras visibles en el mapa de Cuatro Caminos.
export const respuestaMinisterioPrueba = {
  Fecha: '16/10/2026 0:41:22',
  ListaEESSPrecio: [
    { 'Rótulo': 'GALP', Municipio: 'Madrid', IDProvincia: '28', PrecioProducto: '1,490' },
    { 'Rótulo': 'BP', Municipio: 'Madrid', IDProvincia: '28', PrecioProducto: '1,590' },
    { 'Rótulo': 'REPSOL', Municipio: 'Madrid', IDProvincia: '28', PrecioProducto: '1,570' },
    { 'Rótulo': 'REPSOL', Municipio: 'Madrid', IDProvincia: '28', PrecioProducto: '' },
  ],
  ResultadoConsulta: 'OK',
};

export const respuestaReePrueba = {
  included: [
    { type: 'Precio mercado spot', id: '600', attributes: { title: 'Precio mercado spot', values: [{ value: 100 }] } },
    {
      type: 'PVPC',
      id: '1001',
      attributes: {
        title: 'PVPC',
        values: [
          { value: 196.93, datetime: '2026-10-16T00:00:00.000+02:00' },
          { value: 182.79, datetime: '2026-10-16T01:00:00.000+02:00' },
          { value: 174.69, datetime: '2026-10-16T02:00:00.000+02:00' },
        ],
      },
    },
  ],
};

interface DatosCosteRutaPrueba {
  modo: ModoTransporte;
  distanciaKm?: number;
}

interface DatosRutaPrueba extends DatosCosteRutaPrueba {
  idOrigen: string;
  idDestino: string;
  tipo: TipoRuta;
  trayecto: LineaRuta;
  idVehiculo?: string | null;
  coste?: number | null;
  favorito?: boolean;
}

export function solicitudCoste(datos: DatosCosteRutaPrueba): SolicitudCosteRuta {
  const calculada = calculadorRutasFalso(datos.distanciaKm);
  return { distanciaKm: calculada.distanciaKm, modo: datos.modo, duracionMinutos: calculada.duracionMinutos };
}

export function crearRutaGuardada(prisma: PrismaClient, idUsuario: string, datos: DatosRutaPrueba) {
  const costeRuta = solicitudCoste(datos);

  return prisma.ruta.create({
    data: {
      idUsuario,
      idOrigen: datos.idOrigen,
      idDestino: datos.idDestino,
      idVehiculo: datos.idVehiculo ?? null,
      tipo: datos.tipo,
      modo: costeRuta.modo,
      distanciaKm: costeRuta.distanciaKm,
      duracionMinutos: costeRuta.duracionMinutos,
      coste: datos.coste ?? null,
      favorito: datos.favorito ?? false,
      trayecto: {
        type: datos.trayecto.type,
        coordinates: datos.trayecto.coordinates,
      },
    },
  });
}
