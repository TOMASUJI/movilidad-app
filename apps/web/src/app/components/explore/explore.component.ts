import { NgOptimizedImage } from '@angular/common';
import { Component, input, linkedSignal, output } from '@angular/core';

export type ExploreState = 'principal' | 'not-found' | 'invalid-coords';
export type TransportMode = 'coche' | 'bici' | 'a-pie';
export type QuickAction = 'guardados' | 'perfil' | 'ubicacion';
export type CoordinateField = 'latitude' | 'longitude';

export interface Coordinates {
  latitude: string;
  longitude: string;
}

// Un lugar del usuario tal como se muestra en los desplegables de origen y destino
export interface PlaceOption {
  id: string;
  name: string;
}

@Component({
  selector: 'app-explore',
  imports: [NgOptimizedImage],
  templateUrl: './explore.component.html',
  styleUrl: './explore.component.css',
})
export class ExploreComponent {
  readonly state = input<ExploreState>('principal');
  readonly searchText = input('');
  readonly coordinates = input<Coordinates>({ latitude: '', longitude: '' });
  readonly city = input('');
  readonly greeting = input('Hola.');
  readonly originLabel = input('Origen');
  readonly destinationLabel = input('Destino');
  readonly places = input<readonly PlaceOption[]>([]);
  readonly originId = input<string | null>(null);
  readonly destinationId = input<string | null>(null);
  readonly destinationText = input('');
  readonly routeDescription = input('');
  readonly activeTransport = input<TransportMode>('coche');
  // Mensaje de error de la API al añadir un lugar; null = sin error
  readonly placeError = input<string | null>(null);

  readonly stateChange = output<ExploreState>();
  readonly originChange = output<string>();
  readonly destinationChange = output<string>();
  readonly addPlaceByName = output<string>();
  readonly validateCoordinates = output<Coordinates>();
  readonly searchRoutes = output<void>();
  readonly swapLocations = output<void>();
  readonly transportChange = output<TransportMode>();
  readonly quickAction = output<QuickAction>();
  readonly menuAction = output<void>();

  protected readonly activeState = linkedSignal(() => this.state());
  protected readonly activeSearchText = linkedSignal(() => this.searchText());
  protected readonly activeCoordinates = linkedSignal(() => this.coordinates());

  protected readonly transportModes: ReadonlyArray<{
    id: TransportMode;
    label: string;
    icon: string;
  }> = [
    { id: 'coche', label: 'Coche', icon: '/assets/trazo/explore-car.svg' },
    { id: 'bici', label: 'Bici', icon: '/assets/trazo/explore-bike.svg' },
    { id: 'a-pie', label: 'A pie', icon: '/assets/trazo/explore-foot.svg' },
  ];

  protected valor(evento: Event): string {
    return (evento.target as HTMLSelectElement).value;
  }

  protected changeState(state: ExploreState): void {
    this.activeState.set(state);
    this.stateChange.emit(state);
  }

  protected updateSearchText(event: Event): void {
    this.activeSearchText.set((event.target as HTMLInputElement).value);
  }

  protected clearSearchText(): void {
    this.activeSearchText.set('');
  }

  protected updateCoordinate(field: CoordinateField, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.activeCoordinates.update((coordinates) => ({ ...coordinates, [field]: value }));
  }

  protected openCoordinatesState(): void {
    this.changeState('invalid-coords');
  }
}
