import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import {
  SAMPLE_SAVED_PLACES,
  SAMPLE_SAVED_ROUTES,
  type SavedPlace,
  type SavedPlaceKind,
  type SavedRoute,
  type SavedRouteMode,
} from './saved.models';

export type SavedViewState =
  | 'default'
  | 'in-use-error'
  | 'alias-success'
  | 'empty';

type SavedFilter = 'all' | 'places' | 'routes';

@Component({
  selector: 'app-saved',
  standalone: true,
  imports: [NgOptimizedImage],
  templateUrl: './saved.component.html',
  styleUrl: './saved.component.css',
})
export class SavedComponent {
  readonly places = input<readonly SavedPlace[]>(SAMPLE_SAVED_PLACES);
  readonly routes = input<readonly SavedRoute[]>(SAMPLE_SAVED_ROUTES);
  readonly state = input<SavedViewState>('default');

  readonly addPlace = output<void>();
  readonly selectPlace = output<SavedPlace>();
  readonly deletePlace = output<SavedPlace>();
  readonly selectRoute = output<SavedRoute>();
  readonly deleteRoute = output<SavedRoute>();
  readonly exploreMap = output<void>();

  protected readonly activeState = linkedSignal(() => this.state());
  protected readonly activeFilter = signal<SavedFilter>('all');
  protected readonly placeCount = computed(() =>
    this.activeState() === 'empty' ? 0 : this.places().length,
  );
  protected readonly routeCount = computed(() =>
    this.activeState() === 'empty' ? 0 : this.routes().length,
  );
  protected readonly totalCount = computed(
    () => this.placeCount() + this.routeCount(),
  );
  protected readonly visiblePlaces = computed(() =>
    this.activeState() === 'default' && this.activeFilter() !== 'routes'
      ? this.places()
      : [],
  );
  protected readonly visibleRoutes = computed(() =>
    this.activeState() === 'default' && this.activeFilter() !== 'places'
      ? this.routes()
      : [],
  );
  protected readonly exampleHome = computed(
    () =>
      this.places().find((place) => place.kind === 'home') ??
      SAMPLE_SAVED_PLACES[0],
  );

  protected readonly filters: ReadonlyArray<{
    id: SavedFilter;
    label: string;
  }> = [
    { id: 'all', label: 'Todos' },
    { id: 'places', label: 'Lugares' },
    { id: 'routes', label: 'Rutas' },
  ];

  protected readonly previewStates: ReadonlyArray<{
    id: SavedViewState;
    label: string;
  }> = [
    { id: 'default', label: 'Principal' },
    { id: 'in-use-error', label: 'En uso' },
    { id: 'alias-success', label: 'Alias' },
    { id: 'empty', label: 'Vacío' },
  ];

  protected readonly placeIcons: Record<SavedPlaceKind, string> = {
    home: '/assets/trazo/saved-home.svg',
    work: '/assets/trazo/saved-briefcase.svg',
    park: '/assets/trazo/saved-park.svg',
  };

  protected readonly routeIcons: Record<SavedRouteMode, string> = {
    car: '/assets/trazo/saved-car.svg',
    bike: '/assets/trazo/saved-bike.svg',
  };

  protected changeState(state: SavedViewState): void {
    this.activeState.set(state);
    this.activeFilter.set('all');
  }

  protected countFor(filter: SavedFilter): number {
    if (filter === 'places') {
      return this.placeCount();
    }

    if (filter === 'routes') {
      return this.routeCount();
    }

    return this.totalCount();
  }
}
