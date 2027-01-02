import { Component, computed, inject, signal } from '@angular/core';
import { AuthComponent, type CredencialesForm } from './components/auth/auth.component';
import { BottomNavComponent, type BottomTab } from './components/bottom-nav/bottom-nav.component';
import {
  ExploreComponent,
  type Coordinates,
  type ExploreState,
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
import { FORMULARIO_VACIO, MODO_API, TIPO_RUTA, aFormularioVehiculo, kilometros, nombreLugar, numero } from './estado/traducciones';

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
  readonly placeError = signal<string | null>(null);
  // Qué se elige al tocar el mapa: primero el origen y después el destino
  readonly mapTarget = signal<'origen' | 'destino'>('origen');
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
  protected readonly placeOptions = computed(() => this.store.lugares().map((l) => ({ id: l.id, name: nombreLugar(l) })));
  protected readonly originText = computed(() => (this.store.origen() ? nombreLugar(this.store.origen()!) : '—'));
  protected readonly destinationText = computed(() => (this.store.destino() ? nombreLugar(this.store.destino()!) : '—'));
  protected readonly exploreDescription = computed(() =>
    this.mapTarget() === 'origen'
      ? 'Toca el mapa para elegir el origen, o usa los desplegables'
      : 'Toca el mapa para elegir el destino, o usa los desplegables',
  );
  protected readonly savedViewState = computed<SavedViewState>(() =>
    this.store.lugares().length + this.store.rutas().length === 0 ? 'empty' : this.savedState(),
  );

  // Mapa: origen y destino, y la línea de la ruta solo en la pestaña Rutas
  protected readonly pins = computed<MapPin[]>(() =>
    [this.store.origen(), this.store.destino()]
      .filter((lugar) => lugar !== null)
      .map((lugar) => ({ label: nombreLugar(lugar), position: [lugar.latitud, lugar.longitud] })),
  );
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
    this.savedState.set('default');
    this.activeTab.set(tab);
    if (tab === 'rutas') {
      void this.calculate(); // siempre con los datos actuales (lugares, vehículo...)
    }
  }

    protected handleQuickAction(action: QuickAction): void {
    if (action === 'ubicacion') {
      this.locate();
    } else {
      this.selectTab(action);
    }
  }

  // Pide al navegador la ubicación del usuario y la marca en el mapa
    // Pide al navegador la ubicación del usuario y la usa como origen
  private locate(): void {
    if (!navigator.geolocation) {
      this.store.aviso.set('Tu navegador no permite obtener la ubicación.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (posicion) => void this.usePoint([posicion.coords.latitude, posicion.coords.longitude], 'origen'),
      () => this.store.aviso.set('No se ha podido obtener tu ubicación (¿has dado permiso?).'),
    );
  }

  // Al tocar el mapa en Explorar: ese punto pasa a ser el origen o el destino
  protected pickOnMap(posicion: [number, number]): void {
    if (this.activeTab() === 'explorar' && this.exploreState() === 'principal') {
      void this.usePoint(posicion, this.mapTarget());
    }
  }

  private async usePoint([latitud, longitud]: [number, number], como: 'origen' | 'destino'): Promise<void> {
    if (await this.store.usarPunto(latitud, longitud, como)) {
      this.mapTarget.set(como === 'origen' ? 'destino' : 'origen'); // el siguiente toque elige el otro
    }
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

  // ---- Lugares ----
  protected openAddPlace(): void {
    this.selectTab('explorar');
    this.exploreState.set('not-found');
    this.placeError.set(null);
  }

  protected async addPlaceByName(nombre: string): Promise<void> {
    this.placeAdded(await this.store.anadirLugarPorNombre(nombre));
  }

  protected async addPlaceByCoordinates(coordenadas: Coordinates): Promise<void> {
    this.placeAdded(await this.store.anadirLugarPorCoordenadas(coordenadas.latitude, coordenadas.longitude));
  }

  private placeAdded(error: string | null): void {
    this.placeError.set(error);
    if (error === null) this.selectTab('guardados');
  }

  protected async deletePlace(lugar: SavedPlace): Promise<void> {
    const ok = await this.store.eliminarLugar(lugar.id);
    this.savedState.set(ok ? 'default' : 'in-use-error');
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
