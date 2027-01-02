import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewEncapsulation,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';

// Un punto con nombre que se dibuja en el mapa (origen, destino...)
export interface MapPin {
  label: string;
  position: L.LatLngTuple; // [latitud, longitud]
}

@Component({
  selector: 'app-map-canvas',
  templateUrl: './map-canvas.component.html',
  styleUrl: './map-canvas.component.css',
  encapsulation: ViewEncapsulation.None,
})
export class MapCanvasComponent implements AfterViewInit, OnDestroy {
  readonly pins = input<readonly MapPin[]>([]);
  readonly routeLine = input<readonly L.LatLngTuple[] | null>(null);

  // Avisa del punto que se ha tocado en el mapa: [latitud, longitud]
  readonly mapClick = output<[number, number]>();

  private readonly mapElement = viewChild.required<ElementRef<HTMLDivElement>>('mapElement');

  private map: L.Map | null = null;
  private markers: L.Marker[] = [];
  private line: L.Polyline | null = null;

  // effect: se vuelve a ejecutar solo cuando cambian los pins o la línea
  private readonly redraw = effect(() => {
    this.draw(this.pins(), this.routeLine());
  });

  ngAfterViewInit(): void {
    this.map = L.map(this.mapElement().nativeElement, {
      zoomControl: false,
      attributionControl: true,
    }).setView([39.9864, -0.0513], 13);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution:
          '<a href="https://www.esri.com/">Esri</a>, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, and the GIS user community',
        maxZoom: 19,
      },
    ).addTo(this.map);

    this.map.on('click', (evento) => this.mapClick.emit([evento.latlng.lat, evento.latlng.lng]));

    this.draw(this.pins(), this.routeLine());
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }

  private draw(pins: readonly MapPin[], routeLine: readonly L.LatLngTuple[] | null): void {
    const map = this.map;
    if (!map) {
      return;
    }

    // 1. Borra lo dibujado antes
    this.markers.forEach((marker) => marker.remove());
    this.line?.remove();
    this.line = null;

    // 2. Dibuja la ruta y los puntos
    if (routeLine && routeLine.length > 1) {
      this.line = L.polyline([...routeLine], {
        color: '#d46960',
        weight: 4,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);
    }
    this.markers = pins.map(({ label, position }) =>
      L.marker(position, { icon: this.createPlaceIcon(label), keyboard: false }).addTo(map),
    );

    // 3. Encuadra el mapa para que se vea todo
    const puntos = [...(routeLine ?? []), ...pins.map((pin) => pin.position)];
    if (puntos.length > 1) {
      map.fitBounds(L.latLngBounds(puntos), { padding: [60, 60] });
    } else if (puntos.length === 1) {
      map.setView(puntos[0], 14);
    }
  }

  private createPlaceIcon(label: string): L.DivIcon {
    const span = document.createElement('span');
    span.textContent = label; // textContent: el nombre nunca se interpreta como HTML
    return L.divIcon({
      className: '',
      html: `<span style="display:flex;width:68px;height:66px;flex-direction:column;align-items:center;gap:4px"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 0C7.16 0 0 7.16 0 16c0 10.08 16 24 16 24s16-13.92 16-24C32 7.16 24.84 0 16 0Z" fill="var(--color-accent)"/><circle cx="16" cy="16" r="5.5" fill="#fff"/></svg><span style="padding:4px 10px;border-radius:10px;background:var(--color-white-warm);box-shadow:0 2px 8px rgba(43,30,42,.12);color:var(--color-text);font-size:12px;font-weight:600;line-height:14px;white-space:nowrap">${span.innerHTML}</span></span>`,
      iconSize: [68, 66],
      iconAnchor: [34, 40],
    });
  }
}
