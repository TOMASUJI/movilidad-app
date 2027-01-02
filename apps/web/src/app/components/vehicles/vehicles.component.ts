import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, linkedSignal, output } from '@angular/core';
import {
  SAMPLE_VEHICLE_FORM,
  type VehicleEditorMode,
  type VehicleFormData,
  type VehiclesState,
} from './vehicles.models';

type VehicleTextField = 'brand' | 'model' | 'plate' | 'engine' | 'fuelType' | 'avgConsumption';

@Component({
  selector: 'app-vehicles',
  standalone: true,
  imports: [NgOptimizedImage],
  templateUrl: './vehicles.component.html',
  styleUrl: './vehicles.component.css',
})
export class VehiclesComponent {
  readonly selectedVehicle = input<VehicleFormData>(SAMPLE_VEHICLE_FORM);
  readonly initialMode = input<VehicleEditorMode>('add');
  // Lo decide App con la respuesta de la API
  readonly errorMessage = input<string | null>(null);
  readonly deleteBlocked = input(false);

  readonly back = output<void>();
  readonly saveVehicle = output<VehicleFormData>();
  readonly deleteVehicle = output<VehicleFormData>();
  readonly viewActiveRoute = output<void>();

  protected readonly activeState = linkedSignal<VehiclesState>(() =>
    this.deleteBlocked() ? 'delete-active-error' : this.initialMode(),
  );
  protected readonly vehicleForm = linkedSignal(() => ({ ...this.selectedVehicle() }));
  protected readonly isEditing = computed(() => this.activeState() !== 'add');

  protected readonly fuelOptions = ['Gasolina', 'Diésel', 'Híbrido', 'Eléctrico'];

  protected updateField(field: VehicleTextField, value: string): void {
    this.vehicleForm.update((vehicle) => ({ ...vehicle, [field]: value }));
  }

  protected setInputField(field: VehicleTextField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.updateField(field, target.value);
    }
  }

  protected setSelectField(field: VehicleTextField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      this.updateField(field, target.value);
    }
  }

  protected togglePrimary(): void {
    this.vehicleForm.update((vehicle) => ({ ...vehicle, isPrimary: !vehicle.isPrimary }));
  }

  protected submitVehicle(): void {
    this.saveVehicle.emit({ ...this.vehicleForm() });
  }

  protected requestDelete(): void {
    this.deleteVehicle.emit({ ...this.selectedVehicle() });
  }

  protected closeDeleteError(): void {
    this.activeState.set('edit');
  }
}
