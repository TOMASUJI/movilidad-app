import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { Coste, ErrorApi, Lugar, ModoTransporte, Punto, Ruta, RutaCalculada, TipoRuta, Usuario, Vehiculo } from '../api/api.models';
import { TokenService } from '../api/token.service';
import { TrazoApi } from '../api/trazo-api.service';
import type { VehicleFormData } from '../components/vehicles/vehicles.models';
import { aLugarGuardado, aPerfil, aPreferencias, aPunto, aResumenVehiculo, aRutaGuardada, tipoMotorDe } from './traducciones';

// Nombre de la excepción que devolvió la API ('WrongPasswordException', ...), o null si no es de la API
export function errorDe(fallo: unknown): string | null {
  if (fallo instanceof HttpErrorResponse && fallo.error && typeof fallo.error === 'object') {
    return (fallo.error as ErrorApi).error ?? null;
  }
  return null;
}

// Mensaje para el usuario que acompaña al error de la API ('No se ha encontrado ningún lugar...')
export function mensajeDe(fallo: unknown): string {
  if (fallo instanceof HttpErrorResponse && fallo.error && typeof fallo.error === 'object') {
    return (fallo.error as ErrorApi).mensaje ?? 'No se ha podido completar la acción.';
  }
  return 'No se ha podido conectar con el servidor.';
}

const ESPERA_BUSQUEDA_MS = 350; // Se busca cuando el usuario deja de escribir un momento

// El ViewModel de la aplicación (MVVM): guarda el estado en signals y habla con la API.
// Los componentes solo leen estos signals y llaman a sus métodos.
@Injectable({ providedIn: 'root' })
export class TrazoStore {
  private readonly api = inject(TrazoApi);
  private readonly tokens = inject(TokenService);

  // ---- Estado ----
  readonly haySesion = computed(() => this.tokens.token() !== null);
  readonly usuario = signal<Usuario | null>(null);
  readonly vehiculos = signal<Vehiculo[]>([]);
  readonly lugares = signal<Lugar[]>([]);
  readonly rutas = signal<Ruta[]>([]);
  readonly errorAcceso = signal<'login-error' | 'register-error' | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly confirmacion = signal<string | null>(null); // mensaje que se va solo ("Ruta guardada")

  // Cálculo de rutas: origen y destino pueden ser lugares guardados o sitios sin guardar
  readonly origen = signal<Punto | null>(null);
  readonly destino = signal<Punto | null>(null);
  readonly rutaCalculada = signal<RutaCalculada | null>(null);
  readonly coste = signal<Coste | null>(null);
  readonly errorRuta = signal<'missing-vehicle' | 'invalid-destination' | null>(null);
  readonly rutaGuardada = signal(false);
  private ultimaPeticion: { modo: ModoTransporte; tipo: TipoRuta } | null = null;

  // Buscador de lugares
  readonly sugerencias = signal<Punto[]>([]);
  private temporizadorBusqueda: ReturnType<typeof setTimeout> | undefined;
  private numeroBusqueda = 0;

  // ---- Datos ya traducidos para las pantallas ----
  readonly perfil = computed(() => (this.usuario() ? aPerfil(this.usuario()!) : null));
  readonly preferencias = computed(() => (this.usuario() ? aPreferencias(this.usuario()!) : null));
  readonly resumenVehiculos = computed(() =>
    this.vehiculos().map((v) => aResumenVehiculo(v, this.usuario()?.idVehiculoDefecto ?? null)),
  );
  readonly lugaresGuardados = computed(() => this.lugares().map(aLugarGuardado));
  readonly rutasGuardadas = computed(() => this.rutas().map((r) => aRutaGuardada(r, this.lugares())));
  readonly puntosGuardados = computed(() => this.lugares().map(aPunto));

  // ---- Sesión ----
  async iniciarSesion(correo: string, contrasena: string): Promise<void> {
    this.errorAcceso.set(null);
    try {
      const { token } = await this.api.iniciarSesion(correo, contrasena);
      this.tokens.guardar(token);
      this.errorAcceso.set(null);
      await this.cargarTodo();
    } catch {
      this.errorAcceso.set('login-error');
    }
  }

  async registrarse(nombre: string, correo: string, contrasena: string): Promise<void> {
    this.errorAcceso.set(null);
    try {
      await this.api.registrar(correo, contrasena);
    } catch {
      this.errorAcceso.set('register-error');
      return;
    }
    await this.iniciarSesion(correo, contrasena);
    if (nombre.trim()) {
      this.usuario.set(await this.api.modificarCuenta({ nombre: nombre.trim() }));
    }
  }

  async cerrarSesion(): Promise<boolean> {
    try {
      await this.api.cerrarSesion();
    } catch (fallo) {
      if (errorDe(fallo) === 'InProgressProcessException') return false;
    }
    this.olvidarSesion();
    return true;
  }

  async eliminarCuenta(): Promise<boolean> {
    try {
      await this.api.eliminarCuenta();
    } catch {
      return false;
    }
    this.olvidarSesion();
    return true;
  }

  // Al arrancar (o tras iniciar sesión) trae todo lo del usuario
  async cargarTodo(): Promise<void> {
    try {
      this.usuario.set(await this.api.yo());
    } catch {
      this.olvidarSesion(); // token caducado o borrado: vuelta al login
      return;
    }
    const [vehiculos, lugares, rutas] = await Promise.all([
      this.lista(this.api.vehiculos()),
      this.lista(this.api.lugares()),
      this.lista(this.api.rutas()),
    ]);
    this.vehiculos.set(vehiculos);
    this.lugares.set(lugares);
    this.rutas.set(rutas);
  }

  // ---- Perfil ----
  async guardarPerfil(nombre: string, correo: string, telefono: string, ciudad: string): Promise<boolean> {
    try {
      this.usuario.set(await this.api.modificarCuenta({ nombre, correo, telefono, ciudad }));
      return true;
    } catch {
      return false;
    }
  }

  async guardarPreferencias(priorizarEco: boolean): Promise<void> {
    const tipo: TipoRuta = priorizarEco ? 'ECOLOGICA' : 'RAPIDA';
    await this.intentar(async () => {
      const { tipoRutaDefecto } = await this.api.tipoRutaPorDefecto(tipo);
      this.usuario.update((u) => (u ? { ...u, tipoRutaDefecto } : u));
    });
  }

  // ---- Vehículos ----
  // Devuelve el nombre del error para que la pantalla lo muestre, o null si ha ido bien
  async guardarVehiculo(formulario: VehicleFormData): Promise<string | null> {
    const datos = {
      marca: formulario.brand.trim(),
      modelo: formulario.model.trim(),
      matricula: formulario.plate.trim().toUpperCase(),
      motor: formulario.engine.trim(),
      tipoMotor: tipoMotorDe(formulario.fuelType),
      consumo: Number(formulario.avgConsumption.replace(',', '.')),
    };
    try {
      const vehiculo = formulario.id
        ? await this.api.modificarVehiculo(formulario.id, { motor: datos.motor, consumo: datos.consumo })
        : await this.api.altaVehiculo(datos);
      if (formulario.isPrimary) {
        const { idVehiculoDefecto } = await this.api.vehiculoPorDefecto(vehiculo.id);
        this.usuario.update((u) => (u ? { ...u, idVehiculoDefecto } : u));
      }
      this.vehiculos.set(await this.lista(this.api.vehiculos()));
      return null;
    } catch (fallo) {
      return errorDe(fallo) ?? 'ErrorInterno';
    }
  }

  async eliminarVehiculo(id: string): Promise<boolean> {
    try {
      await this.api.eliminarVehiculo(id);
    } catch {
      return false;
    }
    this.vehiculos.update((lista) => lista.filter((v) => v.id !== id));
    return true;
  }

  // ---- Buscar lugares (sin guardar) ----
  // Se llama con cada letra; solo pregunta a la API cuando el usuario para de escribir
  buscarSugerencias(texto: string): void {
    clearTimeout(this.temporizadorBusqueda);
    if (texto.trim().length < 3) {
      this.sugerencias.set([]);
      return;
    }
    this.temporizadorBusqueda = setTimeout(async () => {
      const numero = ++this.numeroBusqueda;
      try {
        const encontrados = await this.api.buscarLugares(texto.trim());
        // Si mientras tanto se ha lanzado otra búsqueda, esta respuesta ya no vale
        if (numero === this.numeroBusqueda) this.sugerencias.set(encontrados);
      } catch (fallo) {
        if (numero === this.numeroBusqueda) {
          this.sugerencias.set([]);
          this.aviso.set(mensajeDe(fallo));
        }
      }
    }, ESPERA_BUSQUEDA_MS);
  }

  limpiarSugerencias(): void {
    clearTimeout(this.temporizadorBusqueda);
    this.sugerencias.set([]);
  }

  // Cómo se llama el sitio tocado en el mapa; si la API no lo sabe, sus coordenadas
  async puntoDelMapa(latitud: number, longitud: number): Promise<Punto> {
    const lat = Number(latitud.toFixed(5)); // 5 decimales ≈ 1 metro
    const lon = Number(longitud.toFixed(5));
    try {
      return await this.api.nombreDe(lat, lon);
    } catch {
      return { nombre: `${lat}, ${lon}`, latitud: lat, longitud: lon };
    }
  }

  // ---- Lugares guardados ----
  // Guarda un sitio elegido en el buscador (HU06, con su nombre real)
  async guardarLugar(punto: Punto): Promise<boolean> {
    try {
      const lugar = await this.api.altaLugarPorCoordenadas(punto.latitud, punto.longitud, punto.nombre);
      this.lugares.update((lista) => [...lista, lugar]);
      this.confirmar('Lugar guardado');
      return true;
    } catch (fallo) {
      this.aviso.set(mensajeDe(fallo));
      return false;
    }
  }

  async eliminarLugar(id: string): Promise<boolean> {
    try {
      await this.api.eliminarLugar(id);
    } catch {
      return false;
    }
    this.lugares.update((lista) => lista.filter((l) => l.id !== id));
    // Si era el origen o el destino, se queda como sitio sin guardar
    this.origen.update((p) => (p?.idLugar === id ? { ...p, idLugar: undefined } : p));
    this.destino.update((p) => (p?.idLugar === id ? { ...p, idLugar: undefined } : p));
    return true;
  }

  // ---- Rutas ----
  intercambiarOrigenDestino(): void {
    const origen = this.origen();
    this.origen.set(this.destino());
    this.destino.set(origen);
  }

  async calcularRuta(modo: ModoTransporte, tipo: TipoRuta): Promise<void> {
    this.ultimaPeticion = { modo, tipo };
    this.rutaCalculada.set(null);
    this.coste.set(null);
    this.errorRuta.set(null);
    this.rutaGuardada.set(false);

    const origen = this.origen();
    const destino = this.destino();
    if (!origen || !destino || mismoSitio(origen, destino)) {
      this.errorRuta.set('invalid-destination');
      return;
    }

    const idVehiculo = modo === 'COCHE' ? (this.usuario()?.idVehiculoDefecto ?? this.vehiculos()[0]?.id) : undefined;
    if (modo === 'COCHE' && !idVehiculo && (tipo === 'ECONOMICA' || tipo === 'ECOLOGICA')) {
      this.errorRuta.set('missing-vehicle');
      return;
    }

    try {
      const ruta = await this.api.calcularRuta(origen, destino, modo, tipo, idVehiculo);
      this.rutaCalculada.set(ruta);
      if (modo === 'COCHE' && !idVehiculo) {
        this.errorRuta.set('missing-vehicle'); // hay ruta, pero sin vehículo no hay coste
        return;
      }
      this.coste.set(await this.api.coste(ruta, modo, idVehiculo).catch(() => null));
    } catch (fallo) {
      this.errorRuta.set(errorDe(fallo) === 'NoVehicleSelectedException' ? 'missing-vehicle' : 'invalid-destination');
    }
  }

  // Guardar una ruta necesita que origen y destino estén guardados: si no lo están, se guardan ahora
  async guardarRutaCalculada(): Promise<void> {
    const ruta = this.rutaCalculada();
    const peticion = this.ultimaPeticion;
    const origen = this.origen();
    const destino = this.destino();
    if (!ruta || !peticion || !origen || !destino || this.rutaGuardada()) return;

    await this.intentar(async () => {
      const idOrigen = await this.idDeLugar(origen);
      const idDestino = await this.idDeLugar(destino);
      this.origen.set({ ...origen, idLugar: idOrigen });
      this.destino.set({ ...destino, idLugar: idDestino });

      const guardada = await this.api.guardarRuta({
        idOrigen,
        idDestino,
        modo: peticion.modo,
        tipo: peticion.tipo,
        distanciaKm: ruta.distanciaKm,
        duracionMinutos: ruta.duracionMinutos,
        trayecto: ruta.trayecto,
        coste: this.coste()?.unidad === 'EUR' ? this.coste()!.valor : undefined,
      });
      this.rutas.update((lista) => [...lista, guardada]);
      this.rutaGuardada.set(true);
      this.confirmar('Ruta guardada');
    });
  }

  async eliminarRuta(id: string): Promise<void> {
    await this.intentar(async () => {
      await this.api.eliminarRuta(id);
      this.rutas.update((lista) => lista.filter((r) => r.id !== id));
    });
  }

  // ---- Ayudas ----
  // Id del lugar guardado de un punto: el suyo, el de un lugar en el mismo sitio, o uno nuevo
  private async idDeLugar(punto: Punto): Promise<string> {
    if (punto.idLugar) return punto.idLugar;
    const existente = this.lugares().find((l) => mismoSitio(l, punto));
    if (existente) return existente.id;
    const nuevo = await this.api.altaLugarPorCoordenadas(punto.latitud, punto.longitud, punto.nombre);
    this.lugares.update((lista) => [...lista, nuevo]);
    return nuevo.id;
  }

  // Las listas vacías la API las responde con un 404 (NoVehiclesRegistered...): para la pantalla es []
  private async lista<T>(peticion: Promise<T[]>): Promise<T[]> {
    try {
      return await peticion;
    } catch {
      return [];
    }
  }

  private async intentar(accion: () => Promise<void>): Promise<void> {
    try {
      this.aviso.set(null);
      await accion();
    } catch (fallo) {
      this.aviso.set(mensajeDe(fallo));
    }
  }

  // Enseña un mensaje de confirmación durante 2,5 segundos
  private confirmar(texto: string): void {
    this.confirmacion.set(texto);
    setTimeout(() => this.confirmacion.set(null), 2500);
  }

  private olvidarSesion(): void {
    this.tokens.borrar();
    this.usuario.set(null);
    this.vehiculos.set([]);
    this.lugares.set([]);
    this.rutas.set([]);
    this.origen.set(null);
    this.destino.set(null);
    this.rutaCalculada.set(null);
  }
}

// Dos sitios son el mismo si sus coordenadas coinciden (con 5 decimales, ≈ 1 metro)
function mismoSitio(a: { latitud: number; longitud: number }, b: { latitud: number; longitud: number }): boolean {
  return a.latitud.toFixed(5) === b.latitud.toFixed(5) && a.longitud.toFixed(5) === b.longitud.toFixed(5);
}
