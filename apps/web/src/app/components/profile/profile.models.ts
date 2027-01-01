export type ProfileTransport = 'coche' | 'bici' | 'a-pie';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
}

export interface UserPreferences {
  usualTransport: ProfileTransport;
  usualVehicleId: string;
  prioritizeEco: boolean;
  avoidTolls: boolean;
  fuelPricePerLiter: number;
}

export interface VehicleSummary {
  id: string;
  name: string;
  plate: string;
  engine: string;
  consumption: string;
  primary: boolean;
}

export const SAMPLE_USER: UserProfile = {
  id: 'ana-martinez',
  name: 'Ana Martínez',
  email: 'ana.martinez@gmail.com',
  phone: '+34 612 34',
  city: 'Madrid, España',
};

export const SAMPLE_PREFERENCES: UserPreferences = {
  usualTransport: 'coche',
  usualVehicleId: 'toyota-yaris',
  prioritizeEco: true,
  avoidTolls: false,
  fuelPricePerLiter: 1.65,
};

export const SAMPLE_VEHICLES: readonly VehicleSummary[] = [
  {
    id: 'toyota-yaris',
    name: 'Toyota Yaris',
    plate: '1234QWR',
    engine: '1,5 L híbrido',
    consumption: '6,0',
    primary: true,
  },
  {
    id: 'volkswagen-polo',
    name: 'Volkswagen Polo',
    plate: '5678TYP',
    engine: '1,0 L gasolina',
    consumption: '5,2',
    primary: false,
  },
];
