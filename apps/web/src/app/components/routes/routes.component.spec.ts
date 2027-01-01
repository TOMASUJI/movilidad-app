import { TestBed } from '@angular/core/testing';
import { RoutesComponent, type RoutesState } from './routes.component';

describe('RoutesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutesComponent],
    }).compileComponents();
  });

  it('switches route previews and emits their actions', () => {
    const fixture = TestBed.createComponent(RoutesComponent);
    const states: RoutesState[] = [];
    const transportChanges: string[] = [];
    let vehicleRequested = false;
    let destinationEditRequested = false;
    let navigationRequested = false;
    let backRequested = false;

    fixture.componentInstance.stateChange.subscribe((state) => states.push(state));
    fixture.componentInstance.transportChange.subscribe((mode) =>
      transportChanges.push(mode),
    );
    fixture.componentInstance.addVehicle.subscribe(() => {
      vehicleRequested = true;
    });
    fixture.componentInstance.editDestination.subscribe(() => {
      destinationEditRequested = true;
    });
    fixture.componentInstance.startNavigation.subscribe(() => {
      navigationRequested = true;
    });
    fixture.componentInstance.backToExplore.subscribe(() => {
      backRequested = true;
    });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const previewButtons = compiled.querySelectorAll<HTMLButtonElement>(
      '.routes-preview__button',
    );

    compiled.querySelector<HTMLButtonElement>('.button-primary')?.click();
    compiled
      .querySelector<HTMLButtonElement>('[aria-label="Medio de transporte"] button:nth-child(2)')
      ?.click();
    previewButtons.item(1).click();
    fixture.detectChanges();

    expect(navigationRequested).toBe(true);
    expect(transportChanges).toEqual(['bici']);
    expect(compiled.textContent).toContain('Sin vehículo seleccionado');
    expect(states).toEqual(['missing-vehicle']);
    compiled.querySelector<HTMLButtonElement>('.button-primary')?.click();
    expect(vehicleRequested).toBe(true);

    previewButtons.item(2).click();
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Destino no válido o ruta no encontrada');

    compiled.querySelector<HTMLButtonElement>('.routes-text-action')?.click();
    compiled
      .querySelector<HTMLButtonElement>('[aria-label="Volver a explorar"]')
      ?.click();
    expect(states).toEqual(['missing-vehicle', 'invalid-destination']);
    expect(destinationEditRequested).toBe(true);
    expect(backRequested).toBe(true);
  });

  it('collapses the detailed sheet and reopens it from the summary', () => {
    const fixture = TestBed.createComponent(RoutesComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const handle = compiled.querySelector<HTMLButtonElement>(
      '.routes-panel__handle',
    );

    expect(handle?.getAttribute('aria-expanded')).toBe('true');
    handle?.click();
    fixture.detectChanges();

    expect(handle?.getAttribute('aria-expanded')).toBe('false');
    expect(
      compiled.querySelector('.routes-panel__details')?.getAttribute('aria-hidden'),
    ).toBe('true');
    expect(compiled.querySelector('.routes-panel__summary')?.textContent).toContain(
      '9 min · 2,6 km',
    );

    compiled.querySelector<HTMLButtonElement>('.routes-panel__summary')?.click();
    fixture.detectChanges();

    expect(handle?.getAttribute('aria-expanded')).toBe('true');
    expect(
      compiled.querySelector('.routes-panel__details')?.getAttribute('aria-hidden'),
    ).toBe('false');
  });
});
