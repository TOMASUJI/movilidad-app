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

  readonly back = output<void>();
  readonly saveVehicle = output<VehicleFormData>();
  readonly deleteVehicle = output<VehicleFormData>();
  readonly viewActiveRoute = output<void>();

  protected readonly activeState = linkedSignal<VehiclesState>(() => this.initialMode());
  protected readonly vehicleForm = linkedSignal(() => {
    const vehicle = this.selectedVehicle();
    return {
      ...vehicle,
      plate: this.initialMode() === 'edit' ? '1234QWS' : vehicle.plate,
    };
  });
  protected readonly isEditing = computed(() => this.activeState() !== 'add');

  protected readonly previewStates: ReadonlyArray<{
    id: VehiclesState;
    label: string;
  }> = [
    { id: 'add', label: 'Añadir' },
    { id: 'edit', label: 'Editar' },
    { id: 'delete-active-error', label: 'En uso' },
  ];

  protected readonly brandOptions = ['Toyota', 'Volkswagen', 'Honda', 'SEAT'];
  protected readonly modelOptions = ['Yaris', 'Polo', 'Corolla', 'Ibiza'];
  protected readonly engineOptions = ['1,5 L híbrido', '1,0 L gasolina', '1,6 L diésel'];
  protected readonly fuelOptions = ['Gasolina', 'Diésel', 'Híbrido', 'Eléctrico'];

  protected changeState(state: VehiclesState): void {
    if (state === 'add') {
      this.vehicleForm.set({ ...SAMPLE_VEHICLE_FORM });
    } else if (state === 'edit') {
      this.vehicleForm.set({
        ...this.selectedVehicle(),
        plate: '1234QWS',
      });
    }

    this.activeState.set(state);
  }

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

  protected submitVehicle(): void {
    this.saveVehicle.emit({ ...this.vehicleForm() });
  }

  protected requestDelete(): void {
    this.deleteVehicle.emit({ ...this.selectedVehicle() });
    this.activeState.set('delete-active-error');
  }

  protected closeDeleteError(): void {
    this.activeState.set('edit');
  }
}
