import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  SAMPLE_PREFERENCES,
  SAMPLE_USER,
  SAMPLE_VEHICLES,
  type ProfileTransport,
  type UserPreferences,
  type UserProfile,
  type VehicleSummary,
} from './profile.models';

export type ProfileState =
  | 'vehicles'
  | 'vehicles-empty'
  | 'preferences'
  | 'edit-profile'
  | 'delete-account-error'
  | 'logout-error';

type ProfileTab = 'vehicles' | 'preferences';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, NgOptimizedImage],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
})
export class ProfileComponent {
  readonly user = input<UserProfile>(SAMPLE_USER);
  readonly preferences = input<UserPreferences>(SAMPLE_PREFERENCES);
  readonly vehicles = input<readonly VehicleSummary[]>(SAMPLE_VEHICLES);
  readonly state = input<ProfileState>('vehicles');
  readonly profileError = input(false);

  readonly saveProfile = output<UserProfile>();
  readonly savePreferences = output<UserPreferences>();
  readonly addVehicle = output<void>();
  readonly editVehicle = output<VehicleSummary>();
  readonly logout = output<void>();
  readonly deleteAccount = output<void>();

  protected readonly activeState = linkedSignal(() => this.state());
  protected readonly activeTab = linkedSignal<ProfileTab>(() =>
    this.state() === 'preferences' ? 'preferences' : 'vehicles',
  );
  protected readonly editingFrom = signal<'vehicles' | 'vehicles-empty'>('vehicles');
  protected readonly profileForm = linkedSignal(() => ({ ...this.user() }));
  protected readonly activePreferences = linkedSignal(() => ({
    ...this.preferences(),
  }));
  protected readonly vehicleCount = computed(() =>
    this.activeState() === 'vehicles-empty' ? 0 : this.vehicles().length,
  );
  protected readonly userInitials = computed(() =>
    this.user()
      .name.split(/\s+/)
      .map((part) => part[0] ?? '')
      .slice(0, 2)
      .join(''),
  );
  protected readonly isVehicleListEmpty = computed(
    () =>
      this.activeState() === 'vehicles-empty' ||
      (this.activeState() === 'vehicles' && this.vehicles().length === 0),
  );
  protected readonly usualVehicle = computed(
    () =>
      this.vehicles().find((vehicle) => vehicle.id === this.activePreferences().usualVehicleId) ??
      this.vehicles()[0] ??
      null,
  );
  protected readonly fuelPriceLabel = computed(
    () =>
      `${new Intl.NumberFormat('es-ES', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(this.activePreferences().fuelPricePerLiter)} €/L`,
  );

  protected readonly previewStates: ReadonlyArray<{
    id: ProfileState;
    label: string;
  }> = [
    { id: 'vehicles', label: 'Vehículos' },
    { id: 'vehicles-empty', label: 'Vacío' },
    { id: 'preferences', label: 'Preferencias' },
    { id: 'edit-profile', label: 'Editar' },
    { id: 'delete-account-error', label: 'Eliminar' },
    { id: 'logout-error', label: 'Salir' },
  ];

  protected readonly transportModes: ReadonlyArray<{
    id: ProfileTransport;
    label: string;
  }> = [
    { id: 'coche', label: 'Coche' },
    { id: 'bici', label: 'Bicicleta' },
    { id: 'a-pie', label: 'A pie' },
  ];

  protected changeState(state: ProfileState): void {
    if (state === 'edit-profile') {
      this.editingFrom.set(this.activeState() === 'vehicles-empty' ? 'vehicles-empty' : 'vehicles');
    }

    this.activeState.set(state);
    this.activeTab.set(state === 'preferences' ? 'preferences' : 'vehicles');
  }

  protected selectTab(tab: ProfileTab): void {
    this.activeTab.set(tab);
    this.activeState.set(
      tab === 'preferences'
        ? 'preferences'
        : this.vehicles().length === 0
          ? 'vehicles-empty'
          : 'vehicles',
    );
  }

  protected openEditProfile(): void {
    this.editingFrom.set(this.isVehicleListEmpty() ? 'vehicles-empty' : 'vehicles');
    this.activeState.set('edit-profile');
  }

  protected returnToProfile(): void {
    this.activeTab.set('vehicles');
    this.activeState.set(this.editingFrom());
  }

  protected setProfileField(field: 'name' | 'email' | 'phone' | 'city', value: string): void {
    this.profileForm.update((profile) => ({ ...profile, [field]: value }));
  }

  protected submitProfile(): void {
    this.saveProfile.emit({ ...this.profileForm() });
  }

  protected submitPreferences(): void {
    this.savePreferences.emit({ ...this.activePreferences() });
  }

  protected setUsualTransport(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) {
      return;
    }

    const mode = this.transportModes.find((option) => option.id === target.value)?.id;
    if (mode) {
      this.activePreferences.update((preferences) => ({
        ...preferences,
        usualTransport: mode,
      }));
    }
  }

  protected togglePreference(preference: 'prioritizeEco' | 'avoidTolls'): void {
    this.activePreferences.update((preferences) => ({
      ...preferences,
      [preference]: !preferences[preference],
    }));
  }

  // El aviso de error solo se enseña si la API lo rechaza (lo decide App con el input state)
  protected requestLogout(): void {
    this.logout.emit();
  }

  protected requestDeleteAccount(): void {
    this.deleteAccount.emit();
  }

  protected closeDialog(): void {
    this.activeTab.set('vehicles');
    this.activeState.set(this.vehicles().length === 0 ? 'vehicles-empty' : 'vehicles');
  }

  protected editVehicleDetails(vehicle: VehicleSummary): void {
    this.editVehicle.emit(vehicle);
  }
}
