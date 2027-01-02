import { Component, computed, inject, signal } from '@angular/core';
import type { Punto } from './api/api.models';
import { AuthComponent, type CredencialesForm } from './components/auth/auth.component';
import { BottomNavComponent, type BottomTab } from './components/bottom-nav/bottom-nav.component';
import { BuscadorLugarComponent } from './components/buscador-lugar/buscador-lugar.component';
import {
  ExploreComponent,
  type ExploreState,
  type PlaceEndpoint,
  type QuickAction,
  type TransportMode,
} from './components/explore/explore.component';
import { MapCanvasComponent, type MapPin } from './components/map-canvas/map-canvas.component';
import { ProfileComponent, type ProfileState } from './components/profile/profile.component';
import type { UserPreferences, UserProfile, VehicleSummary } from './components/profile/profile.models';
import { RoutesComponent, type RouteOption } from './components/routes/routes.component';
import { SavedComponent, type SavedViewState } from './components/saved/saved.component';
import type { SavedPlace, SavedRoute } from './components/saved/saved.models';
import { VehiclesComponent } from './components/vehicles/vehicles.component';
import type { VehicleEditorMode, VehicleFormData } from './components/vehicles/vehicles.models';
import { TrazoStore } from './estado/trazo.store';
import { FORMULARIO_VACIO, MODO_API, TIPO_RUTA, aFormularioVehiculo, kilometros, numero } from './estado/traducciones';

// Para qué se ha abierto el buscador: elegir el origen, el destino o un lugar para guardar
type ModoBuscador = PlaceEndpoint | 'guardar';

// Mensajes para los errores de vehículos que devuelve la API
const ERRORES_VEHICULO: Record<string, string> = {
  CarAlreadyAddedException: 'Este vehículo ya está registrado',
  LicensePlateInvalidException: 'Matrícula no válida (ejemplo: 1234BCD)',
  LicensePlateChangeException: 'No se permite cambiar la matrícula',
  CarBrandMissingException: 'Falta la marca',
  CarModelMissingException: 'Falta el modelo',
  FuelConsumptionInvalidException: 'El consumo no es válido',
  EngineTypeInvalidException: 'El tipo de motor no es válido',
};

// App es la Vista principal: decide qué pantalla se ve y pasa cada acción al TrazoStore (ViewModel)
@Component({
  imports: [
    AuthComponent,
    BottomNavComponent,
    BuscadorLugarComponent,
    ExploreComponent,
    MapCanvasComponent,
    RoutesComponent,
    SavedComponent,
    ProfileComponent,
    VehiclesComponent,
  ],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly store = inject(TrazoStore);

  // ---- Qué se está viendo ----
  readonly activeTab = signal<BottomTab>('explorar');
  readonly exploreState = signal<ExploreState>('principal');
  readonly buscador = signal<ModoBuscador | null>(null); // null = buscador cerrado
  readonly preview = signal<Punto | null>(null);          // sitio que se va a guardar (vista previa)
  // Qué se elige al tocar el mapa: primero el origen y después el destino
  readonly mapTarget = signal<PlaceEndpoint>('origen');
  readonly activeTransport = signal<TransportMode>('coche');
  readonly routeOption = signal<RouteOption>('quick');
  readonly calculating = signal(false);
  readonly savedState = signal<SavedViewState>('default');
  readonly profileState = signal<ProfileState>('vehicles');
  readonly profileError = signal(false);
  readonly vehicleMode = signal<VehicleEditorMode | null>(null);
  readonly selectedVehicle = signal<VehicleFormData>(FORMULARIO_VACIO);
  readonly vehicleError = signal<string | null>(null);
  readonly vehicleDeleteBlocked = signal(false);

  // ---- Datos preparados para las pantallas ----
  protected readonly greeting = computed(() => `Hola, ${this.store.perfil()?.name ?? ''}.`);
  protected readonly originText = computed(() => this.store.origen()?.nombre ?? '');
  protected readonly destinationText = computed(() => this.store.destino()?.nombre ?? '');
  protected readonly exploreDescription = computed(() =>
    this.mapTarget() === 'origen'
      ? 'Busca el origen o toca el mapa para elegirlo'
      : 'Busca el destino o toca el mapa para elegirlo',
  );
  protected readonly tituloBuscador = computed(() => {
    const titulos: Record<ModoBuscador, string> = { origen: 'Origen', destino: 'Destino', guardar: 'Añadir lugar' };
    return titulos[this.buscador() ?? 'origen'];
  });
  protected readonly savedViewState = computed<SavedViewState>(() =>
    this.store.lugares().length + this.store.rutas().length === 0 ? 'empty' : this.savedState(),
  );

  // Mapa: origen, destino y el sitio en vista previa; la línea de la ruta solo en la pestaña Rutas
  protected readonly pins = computed<MapPin[]>(() => {
    if (this.preview()) {
      const p = this.preview()!;
      return [{ label: p.nombre.split(',')[0], position: [p.latitud, p.longitud] }];
    }
    return [this.store.origen(), this.store.destino()]
      .filter((punto) => punto !== null)
      .map((punto) => ({ label: punto.nombre.split(',')[0], position: [punto.latitud, punto.longitud] }));
  });
  protected readonly routeLine = computed(() => {
    const ruta = this.store.rutaCalculada();
    if (this.activeTab() !== 'rutas' || !ruta) return null;
    // GeoJSON da [longitud, latitud]; Leaflet quiere [latitud, longitud]
    return ruta.trayecto.coordinates.map(([lon, lat]) => [lat, lon] as [number, number]);
  });

  // Textos del panel de rutas
  protected readonly routesState = computed(() => this.store.errorRuta() ?? 'results');
  protected readonly durationText = computed(() => {
    const ruta = this.store.rutaCalculada();
    if (ruta) return `${ruta.duracionMinutos} min`;
    return this.calculating() ? 'Calculando…' : '—';
  });
  protected readonly distanceText = computed(() => {
    const ruta = this.store.rutaCalculada();
    return ruta ? kilometros(ruta.distanciaKm) : '—';
  });
  protected readonly costText = computed(() => {
    const coste = this.store.coste();
    if (!coste) return '—';
    return coste.unidad === 'EUR' ? `${numero(coste.valor, 2)} €` : `${Math.round(coste.valor)} kcal`;
  });
  protected readonly costLabel = computed(() => (this.store.coste()?.unidad === 'kcal' ? 'Calorías' : 'Coste estimado'));

  constructor() {
    // Si ya había una sesión guardada en el navegador, carga los datos del usuario
    if (this.store.haySesion()) {
      void this.store.cargarTodo();
    }
  }

  // ---- Acceso ----
  protected login(datos: CredencialesForm): void {
    void this.store.iniciarSesion(datos.correo, datos.contrasena);
  }

  protected register(datos: CredencialesForm): void {
    void this.store.registrarse(datos.nombre, datos.correo, datos.contrasena);
  }

  // ---- Navegación ----
  protected selectTab(tab: BottomTab): void {
    this.vehicleMode.set(null);
    this.exploreState.set('principal');
    this.preview.set(null);
    this.savedState.set('default');
    this.activeTab.set(tab);
    if (tab === 'rutas') {
      void this.calculate(); // siempre con los datos actuales (origen, destino, vehículo...)
    }
  }

  protected handleQuickAction(action: QuickAction): void {
    if (action === 'ubicacion') {
      this.locate(this.mapTarget());
    } else {
      this.selectTab(action);
    }
  }

  // ---- Buscador ----
  protected abrirBuscador(modo: ModoBuscador): void {
    if (modo === 'guardar') this.selectTab('explorar');
    this.store.limpiarSugerencias();
    this.buscador.set(modo);
  }

  protected cerrarBuscador(): void {
    this.store.limpiarSugerencias();
    this.buscador.set(null);
  }

  // Lo elegido en el buscador: origen, destino, o vista previa para guardarlo
  protected elegirPunto(punto: Punto): void {
    const modo = this.buscador();
    this.cerrarBuscador();
    if (modo === 'guardar') {
      this.preview.set(punto);
      this.exploreState.set('preview');
    } else if (modo) {
      this.usarComo(punto, modo);
    }
  }

  protected usarUbicacion(): void {
    const modo = this.buscador();
    this.cerrarBuscador();
    if (modo && modo !== 'guardar') this.locate(modo);
  }

  // ---- Vista previa de un lugar antes de guardarlo ----
  protected async guardarPreview(): Promise<void> {
    const punto = this.preview();
    if (punto && (await this.store.guardarLugar(punto))) {
      this.selectTab('guardados');
    }
  }

  protected cancelarPreview(): void {
    this.preview.set(null);
    this.exploreState.set('principal');
  }

  // ---- Mapa y ubicación ----
  // Al tocar el mapa en Explorar: ese punto (con su nombre real) pasa a ser el origen o el destino
  protected async pickOnMap([latitud, longitud]: [number, number]): Promise<void> {
    if (this.activeTab() !== 'explorar' || this.exploreState() !== 'principal') return;
    const como = this.mapTarget();
    this.usarComo(await this.store.puntoDelMapa(latitud, longitud), como);
  }

  // Pide al navegador la ubicación del usuario y la usa como origen o destino
  private locate(como: PlaceEndpoint): void {
    if (!navigator.geolocation) {
      this.store.aviso.set('Tu navegador no permite obtener la ubicación.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => this.usarComo({ nombre: 'Mi ubicación', latitud: coords.latitude, longitud: coords.longitude }, como),
      () => this.store.aviso.set('No se ha podido obtener tu ubicación (¿has dado permiso?).'),
    );
  }

  private usarComo(punto: Punto, como: PlaceEndpoint): void {
    (como === 'origen' ? this.store.origen : this.store.destino).set(punto);
    this.mapTarget.set(como === 'origen' ? 'destino' : 'origen'); // el siguiente toque elige el otro
  }

  // ---- Rutas ----
  protected showRoutes(): void {
    this.selectTab('rutas');
  }

  protected selectTransport(mode: TransportMode): void {
    this.activeTransport.set(mode);
    // "Económica" es el coste de combustible o luz: solo existe en coche
    if (mode !== 'coche' && this.routeOption() === 'economical') {
      this.routeOption.set('quick');
    }
    if (this.activeTab() === 'rutas') void this.calculate();
  }

  protected selectRouteOption(option: RouteOption): void {
    this.routeOption.set(option);
    void this.calculate();
  }

  private async calculate(): Promise<void> {
    this.calculating.set(true);
    await this.store.calcularRuta(MODO_API[this.activeTransport()], TIPO_RUTA[this.routeOption()]);
    this.calculating.set(false);
  }

  // ---- Lugares guardados ----
  protected async deletePlace(lugar: SavedPlace): Promise<void> {
    const ok = await this.store.eliminarLugar(lugar.id);
    this.savedState.set(ok ? 'default' : 'in-use-error');
  }

  // Tocar un lugar guardado: se usa como destino y se vuelve a Explorar
  protected selectPlace(lugar: SavedPlace): void {
    const punto = this.store.puntosGuardados().find((p) => p.idLugar === lugar.id);
    if (punto) {
      this.usarComo(punto, 'destino');
      this.selectTab('explorar');
    }
  }

  protected deleteRoute(ruta: SavedRoute): void {
    void this.store.eliminarRuta(ruta.id);
  }

  // ---- Perfil ----
  protected async saveProfile(perfil: UserProfile): Promise<void> {
    const ok = await this.store.guardarPerfil(perfil.name, perfil.email, perfil.phone, perfil.city);
    this.profileError.set(!ok);
  }

  protected savePreferences(preferencias: UserPreferences): void {
    void this.store.guardarPreferencias(preferencias.prioritizeEco);
  }

  protected async logout(): Promise<void> {
    if (!(await this.store.cerrarSesion())) this.profileState.set('logout-error');
  }

  protected async deleteAccount(): Promise<void> {
    if (!(await this.store.eliminarCuenta())) this.profileState.set('delete-account-error');
  }

  // ---- Vehículos ----
  protected openAddVehicle(): void {
    this.openVehicleEditor('add', FORMULARIO_VACIO);
  }

  protected openEditVehicle(resumen: VehicleSummary): void {
    const vehiculo = this.store.vehiculos().find((v) => v.id === resumen.id);
    if (vehiculo) {
      this.openVehicleEditor('edit', aFormularioVehiculo(vehiculo, this.store.usuario()?.idVehiculoDefecto ?? null));
    }
  }

  private openVehicleEditor(mode: VehicleEditorMode, formulario: VehicleFormData): void {
    this.selectedVehicle.set({ ...formulario });
    this.vehicleError.set(null);
    this.vehicleDeleteBlocked.set(false);
    this.vehicleMode.set(mode);
    this.activeTab.set('perfil');
  }

  protected async saveVehicle(formulario: VehicleFormData): Promise<void> {
    const error = await this.store.guardarVehiculo(formulario);
    if (error === null) {
      this.backToProfile();
    } else {
      this.vehicleError.set(ERRORES_VEHICULO[error] ?? 'No se ha podido guardar el vehículo');
    }
  }

  protected async deleteVehicle(formulario: VehicleFormData): Promise<void> {
    if (await this.store.eliminarVehiculo(formulario.id)) {
      this.backToProfile();
    } else {
      this.vehicleDeleteBlocked.set(true);
    }
  }

  protected backToProfile(): void {
    this.vehicleMode.set(null);
    this.activeTab.set('perfil');
  }
}
