import { Component, ElementRef, afterNextRender, computed, input, output, signal, viewChild } from '@angular/core';
import type { Punto } from '../../api/api.models';

// Buscador de lugares a pantalla completa (como el de Apple Maps): tu ubicación, tus lugares
// guardados y las sugerencias de la API. Solo avisa de lo que se elige; no guarda nada.
@Component({
  selector: 'app-buscador-lugar',
  templateUrl: './buscador-lugar.component.html',
  styleUrl: './buscador-lugar.component.css',
})
export class BuscadorLugarComponent {
  readonly titulo = input('Buscar lugar');
  readonly guardados = input<readonly Punto[]>([]);
  readonly sugerencias = input<readonly Punto[]>([]);
  readonly mostrarUbicacion = input(true);

  readonly buscar = output<string>();
  readonly elegir = output<Punto>();
  readonly ubicacion = output<void>();
  readonly cerrar = output<void>();

  protected readonly texto = signal('');
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');

  // Tus lugares que encajan con lo escrito (sin distinguir acentos ni mayúsculas)
  protected readonly guardadosFiltrados = computed(() => {
    const buscado = normalizar(this.texto());
    return this.guardados()
      .filter((punto) => normalizar(punto.nombre).includes(buscado))
      .slice(0, 5);
  });

  // Si lo escrito son coordenadas ("39.98, -0.05"), se ofrecen como opción (HU06)
  protected readonly coordenadas = computed<Punto | null>(() => {
    const partes = this.texto().match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!partes) return null;
    const latitud = Number(partes[1]);
    const longitud = Number(partes[2]);
    if (Math.abs(latitud) > 90 || Math.abs(longitud) > 180) return null;
    return { nombre: `${latitud}, ${longitud}`, latitud, longitud };
  });

  constructor() {
    // Al abrirse, el cursor ya está en el campo para escribir
    afterNextRender(() => this.campo()?.nativeElement.focus());
  }

  protected escribir(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.texto.set(valor);
    this.buscar.emit(valor);
  }

  // "Castelló de la Plana, VC, España" → título "Castelló de la Plana" y detalle "VC, España"
  protected titular(nombre: string): string {
    return nombre.split(',')[0].trim();
  }

  protected detalle(nombre: string): string {
    return nombre.split(',').slice(1).join(',').trim();
  }
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
