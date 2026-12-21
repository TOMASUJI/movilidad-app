import { Component, signal } from '@angular/core';
import { BottomNavComponent, type BottomTab } from './components/bottom-nav/bottom-nav.component';
import {
  ExploreComponent,
  type QuickAction,
  type TransportMode,
} from './components/explore/explore.component';
import { MapCanvasComponent } from './components/map-canvas/map-canvas.component';
import { ProfileComponent } from './components/profile/profile.component';
import type { VehicleSummary } from './components/profile/profile.models';
import { SavedComponent } from './components/saved/saved.component';
import { RoutesComponent, type RoutesState } from './components/routes/routes.component';
import { VehiclesComponent } from './components/vehicles/vehicles.component';
import {
  SAMPLE_VEHICLE_FORM,
  type VehicleEditorMode,
  type VehicleFormData,
} from './components/vehicles/vehicles.models';

@Component({
  imports: [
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
  readonly activeTab = signal<BottomTab>('explorar');
  readonly originText = signal('Mi ubicación');
  readonly destinationText = signal('Trabajo');
  readonly activeTransport = signal<TransportMode>('coche');
  readonly routeState = signal<RoutesState>('results');
  readonly vehicleMode = signal<VehicleEditorMode | null>(null);
  readonly selectedVehicle = signal<VehicleFormData>(SAMPLE_VEHICLE_FORM);

  protected selectTab(tab: BottomTab): void {
    this.vehicleMode.set(null);
    this.activeTab.set(tab);
  }

  protected showRoutes(): void {
    this.vehicleMode.set(null);
    this.routeState.set('results');
    this.activeTab.set('rutas');
  }

  protected swapLocations(): void {
    const origin = this.originText();
    this.originText.set(this.destinationText());
    this.destinationText.set(origin);
  }

  protected selectTransport(mode: TransportMode): void {
    this.activeTransport.set(mode);
  }

  protected selectRouteState(state: RoutesState): void {
    this.routeState.set(state);
  }

  protected handleQuickAction(action: QuickAction): void {
    if (action === 'ubicacion') {
      this.selectTab('explorar');
      return;
    }

    this.selectTab(action);
  }

  protected openAddVehicle(): void {
    this.selectedVehicle.set({ ...SAMPLE_VEHICLE_FORM });
    this.vehicleMode.set('add');
    this.activeTab.set('perfil');
  }

  protected openEditVehicle(vehicle: VehicleSummary): void {
    const [brand = '', ...modelParts] = vehicle.name.split(/\s+/);
    this.selectedVehicle.set({
      id: vehicle.id,
      brand,
      model: modelParts.join(' '),
      plate: vehicle.plate,
      engine: vehicle.engine,
      fuelType: 'Gasolina',
      avgConsumption: vehicle.consumption,
      isPrimary: vehicle.primary,
      activeRouteName: vehicle.primary ? 'Casa → Trabajo' : '',
    });
    this.vehicleMode.set('edit');
    this.activeTab.set('perfil');
  }

  protected backToProfile(): void {
    this.vehicleMode.set(null);
    this.activeTab.set('perfil');
  }

  protected viewActiveRoute(): void {
    this.vehicleMode.set(null);
    this.routeState.set('results');
    this.activeTab.set('rutas');
  }
}
