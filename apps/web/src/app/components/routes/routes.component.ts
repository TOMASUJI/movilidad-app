import { NgOptimizedImage } from '@angular/common';
import { Component, input, linkedSignal, output, signal } from '@angular/core';
import type { TransportMode } from '../explore/explore.component';

export type RoutesState =
  | 'results'
  | 'missing-vehicle'
  | 'invalid-destination';

type RouteOption = 'quick' | 'short' | 'eco' | 'economical';

@Component({
  selector: 'app-routes',
  imports: [NgOptimizedImage],
  templateUrl: './routes.component.html',
  styleUrl: './routes.component.css',
})
export class RoutesComponent {
  readonly state = input<RoutesState>('results');
  readonly originText = input('Casa');
  readonly destinationText = input('Trabajo');
  readonly activeTransport = input<TransportMode>('coche');

  readonly stateChange = output<RoutesState>();
  readonly transportChange = output<TransportMode>();
  readonly backToExplore = output<void>();
  readonly startNavigation = output<void>();
  readonly addVehicle = output<void>();
  readonly editDestination = output<void>();

  protected readonly activeState = linkedSignal(() => this.state());
  protected readonly activeRouteOption = signal<RouteOption>('eco');
  protected readonly isSaved = signal(false);
  protected readonly isCollapsed = signal(false);

  protected readonly previewStates: ReadonlyArray<{
    id: RoutesState;
    label: string;
  }> = [
    { id: 'results', label: 'Resultados' },
    { id: 'missing-vehicle', label: 'Vehículo' },
    { id: 'invalid-destination', label: 'Destino' },
  ];

  protected readonly transportModes: ReadonlyArray<{
    id: TransportMode;
    label: string;
    icon: string;
  }> = [
    { id: 'coche', label: 'Coche', icon: '/assets/trazo/explore-car.svg' },
    { id: 'bici', label: 'Bici', icon: '/assets/trazo/explore-bike.svg' },
    { id: 'a-pie', label: 'A pie', icon: '/assets/trazo/explore-foot.svg' },
  ];

  protected readonly routeOptions: ReadonlyArray<{
    id: RouteOption;
    label: string;
    icon?: string;
  }> = [
    { id: 'quick', label: 'Rápida' },
    { id: 'short', label: 'Corta' },
    {
      id: 'eco',
      label: 'Eco',
      icon: '/assets/trazo/route-eco-leaf.svg',
    },
    { id: 'economical', label: 'Económica' },
  ];

  protected changeState(state: RoutesState): void {
    this.activeState.set(state);
    this.stateChange.emit(state);
  }

  protected toggleSheet(): void {
    this.isCollapsed.update((collapsed) => !collapsed);
  }
}
