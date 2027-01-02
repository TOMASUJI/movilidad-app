import { TestBed } from '@angular/core/testing';
import { RoutesComponent, type RouteOption } from './routes.component';

describe('RoutesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoutesComponent] }).compileComponents();
  });

  it('muestra los datos de la ruta que recibe y avisa al cambiar de tipo o guardar', () => {
    const fixture = TestBed.createComponent(RoutesComponent);
    fixture.componentRef.setInput('originText', 'Casa');
    fixture.componentRef.setInput('destinationText', 'Trabajo');
    fixture.componentRef.setInput('durationText', '12 min');
    fixture.componentRef.setInput('distanceText', '9,0 km');
    fixture.componentRef.setInput('costText', '1,25 €');
    const opciones: RouteOption[] = [];
    let guardada = false;
    fixture.componentInstance.routeOptionChange.subscribe((opcion) => opciones.push(opcion));
    fixture.componentInstance.saveRoute.subscribe(() => (guardada = true));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('La ruta más rápida');
    expect(compiled.textContent).toContain('12 min');
    expect(compiled.textContent).toContain('9,0 km');
    expect(compiled.textContent).toContain('1,25 €');

    compiled.querySelector<HTMLButtonElement>('.routes-options__option:nth-child(2)')?.click();
    compiled.querySelector<HTMLButtonElement>('.routes-save')?.click();
    expect(opciones).toEqual(['short']);
    expect(guardada).toBe(true);
  });

  it('en bici no deja elegir la ruta económica', () => {
    const fixture = TestBed.createComponent(RoutesComponent);
    fixture.componentRef.setInput('activeTransport', 'bici');
    fixture.detectChanges();
    const economica = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.routes-options__option:nth-child(4)',
    );

    expect(economica?.textContent).toContain('Económica');
    expect(economica?.disabled).toBe(true);
  });

  it('sin vehículo pide añadir uno', () => {
    const fixture = TestBed.createComponent(RoutesComponent);
    fixture.componentRef.setInput('state', 'missing-vehicle');
    let anadir = false;
    fixture.componentInstance.addVehicle.subscribe(() => (anadir = true));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Sin vehículo seleccionado');
    compiled.querySelector<HTMLButtonElement>('.button-primary')?.click();
    expect(anadir).toBe(true);
  });
});
