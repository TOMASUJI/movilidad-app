import { NgOptimizedImage } from '@angular/common';
import { Component, input, linkedSignal, output } from '@angular/core';

export type ExploreState = 'principal' | 'not-found' | 'invalid-coords';
export type TransportMode = 'coche' | 'bici' | 'a-pie';
export type PlaceEndpoint = 'origen' | 'destino';
export type QuickAction = 'guardados' | 'perfil' | 'ubicacion';
export type CoordinateField = 'latitude' | 'longitude';

export interface Coordinates {
  latitude: string;
  longitude: string;
}

@Component({
  selector: 'app-explore',
  imports: [NgOptimizedImage],
  templateUrl: './explore.component.html',
  styleUrl: './explore.component.css',
})
export class ExploreComponent {
  readonly state = input<ExploreState>('principal');
  readonly searchText = input('Higo');
  readonly coordinates = input<Coordinates>({
    latitude: '91.0000',
    longitude: '-3.6980',
  });
  readonly city = input('Madrid, España');
  readonly greeting = input('Hola, Ana.');
  readonly originLabel = input('Origen');
  readonly originText = input('Mi ubicación');
  readonly destinationLabel = input('Destino');
  readonly destinationText = input('Trabajo');
  readonly routeDescription = input('En coche · 12 min · 3,2 km');
  readonly activeTransport = input<TransportMode>('coche');

  readonly stateChange = output<ExploreState>();
  readonly searchTextChange = output<string>();
  readonly clearSearch = output<void>();
  readonly coordinatesChange = output<Coordinates>();
  readonly searchRoutes = output<void>();
  readonly searchPlace = output<PlaceEndpoint>();
  readonly validateCoordinates = output<void>();
  readonly swapLocations = output<void>();
  readonly transportChange = output<TransportMode>();
  readonly quickAction = output<QuickAction>();
  readonly menuAction = output<void>();

  protected readonly activeState = linkedSignal(() => this.state());
  protected readonly activeSearchText = linkedSignal(() => this.searchText());
  protected readonly activeCoordinates = linkedSignal(() => this.coordinates());
  protected readonly previewStates: ReadonlyArray<{
    id: ExploreState;
    label: string;
    accessibleLabel: string;
  }> = [
    { id: 'principal', label: 'Principal', accessibleLabel: 'Estado principal' },
    {
      id: 'not-found',
      label: 'No encontrado',
      accessibleLabel: 'Estado lugar no encontrado',
    },
    {
      id: 'invalid-coords',
      label: 'Coordenadas',
      accessibleLabel: 'Estado coordenadas no válidas',
    },
  ];

  protected readonly transportModes: ReadonlyArray<{
    id: TransportMode;
    label: string;
    icon: string;
  }> = [
    {
      id: 'coche',
      label: 'Coche',
      icon: '/assets/trazo/explore-car.svg',
    },
    {
      id: 'bici',
      label: 'Bici',
      icon: '/assets/trazo/explore-bike.svg',
    },
    {
      id: 'a-pie',
      label: 'A pie',
      icon: '/assets/trazo/explore-foot.svg',
    },
  ];

  protected changeState(state: ExploreState): void {
    this.activeState.set(state);
    this.stateChange.emit(state);
  }

  protected updateSearchText(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    this.activeSearchText.set(target.value);
    this.searchTextChange.emit(target.value);
  }

  protected clearSearchText(): void {
    this.activeSearchText.set('');
    this.searchTextChange.emit('');
    this.clearSearch.emit();
  }

  protected updateCoordinate(field: CoordinateField, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    const coordinates = {
      ...this.activeCoordinates(),
      [field]: target.value,
    };
    this.activeCoordinates.set(coordinates);
    this.coordinatesChange.emit(coordinates);
  }

  protected openCoordinatesState(): void {
    this.changeState('invalid-coords');
  }
}
