import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewEncapsulation,
  effect,
  input,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';

@Component({
  selector: 'app-map-canvas',
  templateUrl: './map-canvas.component.html',
  styleUrl: './map-canvas.component.css',
  encapsulation: ViewEncapsulation.None,
})
export class MapCanvasComponent implements AfterViewInit, OnDestroy {
  readonly showRoutePins = input<boolean>(true);
  readonly showRouteLine = input<boolean>(false);

  private readonly mapElement = viewChild.required<ElementRef<HTMLDivElement>>('mapElement');

  private map: L.Map | null = null;
  private routeMarkers: L.Marker[] = [];
  private routeLine: L.Polyline | null = null;

  private readonly syncRouteMarkers = effect(() => {
    this.updateRouteMarkers(this.showRoutePins());
  });

  private readonly syncRouteLine = effect(() => {
    this.updateRouteLine(this.showRouteLine());
  });

  ngAfterViewInit(): void {
    this.map = L.map(this.mapElement().nativeElement, {
      zoomControl: false,
      attributionControl: true,
    }).setView([40.4465, -3.698], 15);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution:
          '<a href="https://www.esri.com/">Esri</a>, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, and the GIS user community',
        maxZoom: 19,
      },
    ).addTo(this.map);

    this.updateRouteLine(this.showRouteLine());
    this.updateRouteMarkers(this.showRoutePins());
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
    this.routeLine = null;
  }

  private updateRouteLine(show: boolean): void {
    const map = this.map;
    this.routeLine?.remove();
    this.routeLine = null;

    if (!map || !show) {
      return;
    }

    this.routeLine = L.polyline(
      [
        [40.4472, -3.7035],
        [40.4466, -3.7023],
        [40.4468, -3.7009],
        [40.4459, -3.6999],
        [40.4461, -3.6984],
        [40.4452, -3.6974],
        [40.4454, -3.6958],
        [40.4447, -3.6948],
        [40.4451, -3.6935],
        [40.4458, -3.6922],
      ],
      {
        color: '#d46960',
        weight: 4,
        lineCap: 'round',
        lineJoin: 'round',
      },
    ).addTo(map);
  }

  private updateRouteMarkers(show: boolean): void {
    const map = this.map;
    if (!map) {
      return;
    }

    this.routeMarkers.forEach((marker) => marker.remove());
    this.routeMarkers = [];

    if (!show) {
      return;
    }

    const currentLocation = L.marker([40.4438, -3.6985], {
      icon: L.divIcon({
        className: '',
        html: '<span style="display:flex;width:32px;height:32px;align-items:center;justify-content:center;border-radius:50%;background:rgba(220,212,232,.75)"><span style="width:8px;height:8px;border-radius:50%;background:var(--color-text)"></span></span>',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      }),
      keyboard: false,
    }).addTo(map);

    const routeLocations: ReadonlyArray<{
      label: string;
      position: L.LatLngTuple;
    }> = [
      { label: 'Casa', position: [40.4472, -3.7035] },
      { label: 'Trabajo', position: [40.4458, -3.6922] },
    ];

    this.routeMarkers = [
      currentLocation,
      ...routeLocations.map(({ label, position }) =>
        L.marker(position, {
          icon: this.createPlaceIcon(label),
          keyboard: false,
        }).addTo(map),
      ),
    ];
  }

  private createPlaceIcon(label: string): L.DivIcon {
    return L.divIcon({
      className: '',
      html: `<span style="display:flex;width:68px;height:66px;flex-direction:column;align-items:center;gap:4px"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 0C7.16 0 0 7.16 0 16c0 10.08 16 24 16 24s16-13.92 16-24C32 7.16 24.84 0 16 0Z" fill="var(--color-accent)"/><circle cx="16" cy="16" r="5.5" fill="#fff"/></svg><span style="padding:4px 10px;border-radius:10px;background:var(--color-white-warm);box-shadow:0 2px 8px rgba(43,30,42,.12);color:var(--color-text);font-size:12px;font-weight:600;line-height:14px;white-space:nowrap">${label}</span></span>`,
      iconSize: [68, 66],
      iconAnchor: [34, 40],
    });
  }
}
