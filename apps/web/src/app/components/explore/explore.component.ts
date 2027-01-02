import { NgOptimizedImage } from '@angular/common';
import { Component, input, output } from '@angular/core';

export type ExploreState = 'principal' | 'preview';
export type TransportMode = 'coche' | 'bici' | 'a-pie';
export type PlaceEndpoint = 'origen' | 'destino';
export type QuickAction = 'guardados' | 'perfil' | 'ubicacion';

@Component({
  selector: 'app-explore',
  imports: [NgOptimizedImage],
  templateUrl: './explore.component.html',
  styleUrl: './explore.component.css',
})
export class ExploreComponent {
  readonly state = input<ExploreState>('principal');
  readonly city = input('');
  readonly greeting = input('Hola.');
  readonly originLabel = input('Origen');
  readonly originText = input('');
  readonly destinationLabel = input('Destino');
  readonly destinationText = input('');
  readonly routeDescription = input('');
  readonly activeTransport = input<TransportMode>('coche');
  readonly previewName = input(''); // nombre del sitio que se va a guardar (estado 'preview')

  readonly searchPlace = output<PlaceEndpoint>();
  readonly searchRoutes = output<void>();
  readonly swapLocations = output<void>();
  readonly transportChange = output<TransportMode>();
  readonly quickAction = output<QuickAction>();
  readonly menuAction = output<void>();
  readonly savePreview = output<void>();
  readonly cancelPreview = output<void>();

  protected readonly activeState = this.state;

  protected readonly transportModes: ReadonlyArray<{
    id: TransportMode;
    label: string;
    icon: string;
  }> = [
    { id: 'coche', label: 'Coche', icon: '/assets/trazo/explore-car.svg' },
    { id: 'bici', label: 'Bici', icon: '/assets/trazo/explore-bike.svg' },
    { id: 'a-pie', label: 'A pie', icon: '/assets/trazo/explore-foot.svg' },
  ];
}
