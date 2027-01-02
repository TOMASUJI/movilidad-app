import { TestBed } from '@angular/core/testing';
import type { Punto } from '../../api/api.models';
import { BuscadorLugarComponent } from './buscador-lugar.component';

const CASA: Punto = { nombre: 'Casa', latitud: 39.98, longitud: -0.05, idLugar: 'l1' };
const CASTELLO: Punto = { nombre: 'Castelló de la Plana, VC, España', latitud: 39.98, longitud: -0.04 };

describe('BuscadorLugarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BuscadorLugarComponent] }).compileComponents();
  });

  function escribir(compiled: HTMLElement, texto: string): void {
    const campo = compiled.querySelector<HTMLInputElement>('.buscador__campo')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
  }

  it('avisa de lo que se escribe y enseña tus lugares y las sugerencias', () => {
    const fixture = TestBed.createComponent(BuscadorLugarComponent);
    fixture.componentRef.setInput('guardados', [CASA]);
    fixture.componentRef.setInput('sugerencias', [CASTELLO]);
    const buscado: string[] = [];
    const elegidos: Punto[] = [];
    fixture.componentInstance.buscar.subscribe((texto) => buscado.push(texto));
    fixture.componentInstance.elegir.subscribe((punto) => elegidos.push(punto));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    escribir(compiled, 'cas');
    fixture.detectChanges();

    expect(buscado).toEqual(['cas']);
    expect(compiled.textContent).toContain('Casa');
    expect(compiled.textContent).toContain('Castelló de la Plana');
    expect(compiled.textContent).toContain('VC, España'); // el resto del nombre, como detalle

    const opciones = compiled.querySelectorAll<HTMLButtonElement>('.buscador__opcion');
    opciones[opciones.length - 1].click();
    expect(elegidos).toEqual([CASTELLO]);
  });

  it('si se escriben coordenadas, las ofrece como opción', () => {
    const fixture = TestBed.createComponent(BuscadorLugarComponent);
    fixture.componentRef.setInput('mostrarUbicacion', false);
    const elegidos: Punto[] = [];
    fixture.componentInstance.elegir.subscribe((punto) => elegidos.push(punto));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    escribir(compiled, '39.98, -0.05');
    fixture.detectChanges();
    expect(compiled.textContent).not.toContain('Mi ubicación');
    compiled.querySelector<HTMLButtonElement>('.buscador__opcion')?.click();

    expect(elegidos).toEqual([{ nombre: '39.98, -0.05', latitud: 39.98, longitud: -0.05 }]);
  });
});
