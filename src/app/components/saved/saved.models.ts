export type SavedPlaceKind = 'home' | 'work' | 'park';
export type SavedRouteMode = 'car' | 'bike';

export interface SavedPlace {
  id: string;
  name: string;
  address: string;
  kind: SavedPlaceKind;
}

export interface SavedRoute {
  id: string;
  origin: string;
  destination: string;
  mode: SavedRouteMode;
  duration: string;
  distance: string;
  eco: boolean;
}

export const SAMPLE_SAVED_PLACES: readonly SavedPlace[] = [
  {
    id: 'home',
    name: 'Casa',
    address: 'C. de Teruel, 15',
    kind: 'home',
  },
  {
    id: 'work',
    name: 'Trabajo',
    address: 'C. de Agustín de Betancourt, 4',
    kind: 'work',
  },
  {
    id: 'park',
    name: 'Parque',
    address: 'Distrito de Retiro',
    kind: 'park',
  },
];

export const SAMPLE_SAVED_ROUTES: readonly SavedRoute[] = [
  {
    id: 'home-work',
    origin: 'Casa',
    destination: 'Trabajo',
    mode: 'car',
    duration: '9 min',
    distance: '2,6 km',
    eco: true,
  },
  {
    id: 'garden-home',
    origin: 'Jardín',
    destination: 'Casa',
    mode: 'bike',
    duration: '20 min',
    distance: '4,7 km',
    eco: false,
  },
];
