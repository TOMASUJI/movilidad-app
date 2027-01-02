import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { Coste, ErrorApi, Lugar, ModoTransporte, Ruta, RutaCalculada, TipoRuta, Usuario, Vehiculo } from '../api/api.models';
import { TokenService } from '../api/token.service';
import { TrazoApi } from '../api/trazo-api.service';
import type { VehicleFormData } from '../components/vehicles/vehicles.models';
import { aLugarGuardado, aPerfil, aPreferencias, aResumenVehiculo, aRutaGuardada, tipoMotorDe } from './traducciones';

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
  readonly confirmacion = signal<string | null>(null); // mensaje verde que se va solo ("Ruta guardada")

  // Cálculo de rutas
  readonly idOrigen = signal<string | null>(null);
  readonly idDestino = signal<string | null>(null);
  readonly rutaCalculada = signal<RutaCalculada | null>(null);
  readonly coste = signal<Coste | null>(null);
  readonly errorRuta = signal<'missing-vehicle' | 'invalid-destination' | null>(null);
  readonly rutaGuardada = signal(false);
  private ultimaPeticion: { modo: ModoTransporte; tipo: TipoRuta } | null = null;

  // ---- Datos ya traducidos para las pantallas ----
  readonly perfil = computed(() => (this.usuario() ? aPerfil(this.usuario()!) : null));
  readonly preferencias = computed(() => (this.usuario() ? aPreferencias(this.usuario()!) : null));
  readonly resumenVehiculos = computed(() =>
    this.vehiculos().map((v) => aResumenVehiculo(v, this.usuario()?.idVehiculoDefecto ?? null)),
  );
  readonly lugaresGuardados = computed(() => this.lugares().map(aLugarGuardado));
  readonly rutasGuardadas = computed(() => this.rutas().map((r) => aRutaGuardada(r, this.lugares())));
  readonly origen = computed(() => this.lugares().find((l) => l.id === this.idOrigen()) ?? null);
  readonly destino = computed(() => this.lugares().find((l) => l.id === this.idDestino()) ?? null);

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
    this.idOrigen.set(lugares[0]?.id ?? null);
    this.idDestino.set(lugares[1]?.id ?? null);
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

  // ---- Lugares ----
    // Devuelven null si ha ido bien, o el mensaje de error para enseñarlo en la pantalla
  async anadirLugarPorNombre(toponimo: string): Promise<string | null> {
    return this.anadirLugar(() => this.api.altaLugarPorToponimo(toponimo.trim()));
  }

  async anadirLugarPorCoordenadas(latitud: string, longitud: string): Promise<string | null> {
    const lat = Number(latitud.replace(',', '.'));
    const lon = Number(longitud.replace(',', '.'));
    if (!latitud.trim() || !longitud.trim() || Number.isNaN(lat) || Number.isNaN(lon)) return 'Coordenadas no válidas';
    return this.anadirLugar(() => this.api.altaLugarPorCoordenadas(lat, lon));
  }

  // Usa un punto del mapa (o tu ubicación) como origen o destino.
  // Si ya es uno de tus lugares lo reutiliza; si no, lo da de alta por coordenadas (HU06).
  async usarPunto(latitud: number, longitud: number, como: 'origen' | 'destino'): Promise<boolean> {
    const lat = Number(latitud.toFixed(5)); // 5 decimales ≈ 1 metro
    const lon = Number(longitud.toFixed(5));
    let lugar = this.lugares().find((l) => l.latitud === lat && l.longitud === lon);
    if (!lugar) {
      try {
        const nuevo = await this.api.altaLugarPorCoordenadas(lat, lon);
        this.lugares.update((lista) => [...lista, nuevo]);
        lugar = nuevo;
      } catch (fallo) {
        this.aviso.set(mensajeDe(fallo));
        return false;
      }
    }
    (como === 'origen' ? this.idOrigen : this.idDestino).set(lugar.id);
    return true;
  }

  async eliminarLugar(id: string): Promise<boolean> {
    try {
      await this.api.eliminarLugar(id);
    } catch {
      return false;
    }
    this.lugares.update((lista) => lista.filter((l) => l.id !== id));
    if (this.idOrigen() === id) this.idOrigen.set(null);
    if (this.idDestino() === id) this.idDestino.set(null);
    return true;
  }

  // ---- Rutas ----
  intercambiarOrigenDestino(): void {
    const origen = this.idOrigen();
    this.idOrigen.set(this.idDestino());
    this.idDestino.set(origen);
  }

  async calcularRuta(modo: ModoTransporte, tipo: TipoRuta): Promise<void> {
    this.ultimaPeticion = { modo, tipo };
    this.rutaCalculada.set(null);
    this.coste.set(null);
    this.errorRuta.set(null);
    this.rutaGuardada.set(false);

    const origen = this.idOrigen();
    const destino = this.idDestino();
    if (!origen || !destino || origen === destino) {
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

  async guardarRutaCalculada(): Promise<void> {
    const ruta = this.rutaCalculada();
    const peticion = this.ultimaPeticion;
    if (!ruta || !peticion || this.rutaGuardada()) return;

    await this.intentar(async () => {
      const guardada = await this.api.guardarRuta({
        idOrigen: this.idOrigen()!,
        idDestino: this.idDestino()!,
        modo: peticion.modo,
        tipo: peticion.tipo,
        distanciaKm: ruta.distanciaKm,
        duracionMinutos: ruta.duracionMinutos,
        trayecto: ruta.trayecto,
        coste: this.coste()?.unidad === 'EUR' ? this.coste()!.valor : undefined,
      });
      this.rutas.update((lista) => [...lista, guardada]);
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
  private async anadirLugar(alta: () => Promise<Lugar>): Promise<string | null> {
    try {
      const lugar = await alta();
      this.lugares.update((lista) => [...lista, lugar]);
      // Los primeros lugares se eligen solos como origen y destino
      if (!this.idOrigen()) this.idOrigen.set(lugar.id);
      else if (!this.idDestino()) this.idDestino.set(lugar.id);
      return null;
    } catch (fallo) {
      return mensajeDe(fallo);
    }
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
    this.rutaCalculada.set(null);
  }


}
