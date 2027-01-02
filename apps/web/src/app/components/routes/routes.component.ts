import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import type { TransportMode } from '../explore/explore.component';

export type RoutesState = 'results' | 'missing-vehicle' | 'invalid-destination';
export type RouteOption = 'quick' | 'short' | 'eco' | 'economical';

@Component({
  selector: 'app-routes',
  imports: [NgOptimizedImage],
  templateUrl: './routes.component.html',
  styleUrl: './routes.component.css',
})
export class RoutesComponent {
  readonly state = input<RoutesState>('results');
  readonly originText = input('');
  readonly destinationText = input('');
  readonly activeTransport = input<TransportMode>('coche');
  readonly routeOption = input<RouteOption>('quick');
  // Los datos de la ruta ya preparados para mostrar ("12 min", "9,0 km", "1,25 €")
  readonly durationText = input('—');
  readonly distanceText = input('—');
  readonly costText = input('—');
  readonly costLabel = input('Coste estimado');
  readonly saved = input(false);

  readonly transportChange = output<TransportMode>();
  readonly routeOptionChange = output<RouteOption>();
  readonly saveRoute = output<void>();
  readonly backToExplore = output<void>();
  readonly addVehicle = output<void>();
  readonly editDestination = output<void>();

  protected readonly activeState = linkedSignal(() => this.state());
  protected readonly isCollapsed = signal(false);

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
    { id: 'eco', label: 'Eco', icon: '/assets/trazo/route-eco-leaf.svg' },
    { id: 'economical', label: 'Económica' },
  ];

  // Título del panel según el tipo de ruta elegido
  protected readonly optionTitle = computed(() => {
    const titulos: Record<RouteOption, string> = {
      quick: 'La ruta más rápida',
      short: 'La ruta más corta',
      eco: 'Un camino más tranquilo',
      economical: 'La ruta más económica',
    };
    return titulos[this.routeOption()];
  });

  protected toggleSheet(): void {
    this.isCollapsed.update((collapsed) => !collapsed);
  }
}
