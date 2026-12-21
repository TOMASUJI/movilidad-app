export type VehicleEditorMode = 'add' | 'edit';

export type VehiclesState = VehicleEditorMode | 'delete-active-error';

export interface VehicleFormData {
  id: string;
  brand: string;
  model: string;
  plate: string;
  engine: string;
  fuelType: string;
  avgConsumption: string;
  isPrimary: boolean;
  activeRouteName: string;
}

export const SAMPLE_VEHICLE_FORM: VehicleFormData = {
  id: 'toyota-yaris',
  brand: 'Toyota',
  model: 'Yaris',
  plate: '1234QWR',
  engine: '1,5 L híbrido',
  fuelType: 'Gasolina',
  avgConsumption: '6,0',
  isPrimary: true,
  activeRouteName: 'Casa → Trabajo',
};
